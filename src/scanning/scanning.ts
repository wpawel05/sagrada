import * as tf from "@tensorflow/tfjs";
import { NUM_ROWS, NUM_COLUMNS, VALUES, COLORS, Board } from "@/game/types";

type ModelType = {
  colorsModel: tf.LayersModel;
  numbersModel: tf.LayersModel;
};
let modelPromise: Promise<ModelType> | null = null;

export const loadModel = (): Promise<ModelType> => {
  if (modelPromise) {
    return modelPromise;
  }

  modelPromise = Promise.all(
    ["/tfjs/colors/model.json", "/tfjs/numbers/model.json"].map((path) =>
      tf.loadLayersModel(path),
    ),
  ).then(([colorsModel, numbersModel]) => ({ colorsModel, numbersModel }));

  // Allow a retry after a failed download
  modelPromise.catch(() => {
    modelPromise = null;
  });

  return modelPromise;
};

const CELL_SIZE = 32;
// The photo has twice the resolution of the model input and a margin of one cell
const PHOTO_CELL_SIZE = 2 * CELL_SIZE;
export const PHOTO_MARGIN_CELLS = 1;
export const PHOTO_WIDTH =
  PHOTO_CELL_SIZE * (NUM_COLUMNS + 2 * PHOTO_MARGIN_CELLS);
export const PHOTO_HEIGHT =
  PHOTO_CELL_SIZE * (NUM_ROWS + 2 * PHOTO_MARGIN_CELLS);

const NUM_CELLS = NUM_ROWS * NUM_COLUMNS;

const numberLabels = [null, ...VALUES];
const colorLabels = [null, ...COLORS];

// Slightly different grid placements, to make up for imprecise framing
const SHIFTS = [-0.3, -0.15, 0, 0.15, 0.3];
const SCALES = [0.88, 1, 1.12];
const placements = SCALES.flatMap((scale) =>
  SHIFTS.flatMap((x) => SHIFTS.map((y) => ({ x, y, scale }))),
);
const NUM_BEST_PLACEMENTS = 5;

const cellBoxes = placements.flatMap(({ x, y, scale }) => {
  const size = PHOTO_CELL_SIZE * scale;
  const step = size / CELL_SIZE;
  const left = PHOTO_WIDTH / 2 + x * PHOTO_CELL_SIZE - (size * NUM_COLUMNS) / 2;
  const top = PHOTO_HEIGHT / 2 + y * PHOTO_CELL_SIZE - (size * NUM_ROWS) / 2;

  // cropAndResize expects normalized centers of the corner pixels
  const range = (start: number, length: number) => [
    (start + step / 2 - 0.5) / (length - 1),
    (start + size - step / 2 - 0.5) / (length - 1),
  ];

  return Array.from({ length: NUM_CELLS }, (_, cell) => {
    const [x1, x2] = range(left + (cell % NUM_COLUMNS) * size, PHOTO_WIDTH);
    const [y1, y2] = range(
      top + Math.floor(cell / NUM_COLUMNS) * size,
      PHOTO_HEIGHT,
    );
    return [y1, x1, y2, x2];
  });
});

const WHITE_PERCENTILE = 0.97;
const WHITE_LEVEL = 0.95 * 255;
const MAX_COLOR_CAST = 1.8;

// White balance based on the pips, the brightest part of the board
export const getWhiteBalance = (pixels: ArrayLike<number>) => {
  const levels = [0, 1, 2].map((channel) => {
    const values = Array.from(
      { length: Math.floor(pixels.length / 3) },
      (_, i) => pixels[i * 3 + channel],
    ).sort((a, b) => a - b);

    return Math.max(values[Math.floor(values.length * WHITE_PERCENTILE)], 1);
  });
  const brightest = Math.max(...levels);
  // With only a few dice, the brightest pixels may not be white at all
  const isWhite = brightest / Math.min(...levels) <= MAX_COLOR_CAST;

  return levels.map((level) =>
    Math.min(Math.max(WHITE_LEVEL / (isWhite ? level : brightest), 0.7), 4),
  );
};

const argMax = (values: number[]) => values.indexOf(Math.max(...values));

// How sure both models are, provided they agree whether each cell is empty
const getPlacementScore = (colors: number[][], numbers: number[][]) =>
  colors.reduce((sum, [emptyColor, ...colorScores], cell) => {
    const [emptyNumber, ...numberScores] = numbers[cell];

    return (
      sum +
      emptyColor * emptyNumber +
      Math.max(...colorScores) * Math.max(...numberScores)
    );
  }, 0);

export const scan = async (
  image: Parameters<typeof tf.browser.fromPixels>[0],
) => {
  const models = await loadModel();

  const photo = tf.browser.fromPixels(image);
  const [height, width, numChannels] = photo.shape;
  if (width !== PHOTO_WIDTH || height !== PHOTO_HEIGHT || numChannels !== 3) {
    photo.dispose();
    throw new RangeError(`Invalid image size`);
  }

  const margin = PHOTO_MARGIN_CELLS * PHOTO_CELL_SIZE;
  const gridPixels = tf.tidy(() =>
    photo
      .slice([margin, margin], [height - 2 * margin, width - 2 * margin])
      .dataSync(),
  );
  const gains = getWhiteBalance(gridPixels);

  // Balancing helps in poor light, but can hurt when there are few dice
  const variants = [[1, 1, 1], gains].map((variantGains) =>
    tf.tidy(() => {
      const balanced = photo
        .toFloat()
        .mul(tf.tensor1d(variantGains))
        .div(255)
        .clipByValue(0, 1)
        .expandDims<tf.Tensor4D>(0);
      const cells = tf.image.cropAndResize(
        balanced,
        tf.tensor2d(cellBoxes),
        tf.zeros([cellBoxes.length], "int32") as tf.Tensor1D,
        [CELL_SIZE, CELL_SIZE],
      );

      return [models.colorsModel, models.numbersModel].map((model) => {
        const scores = model.predict(cells, { batchSize: 300 }) as tf.Tensor;
        return scores
          .reshape<tf.Tensor3D>([placements.length, NUM_CELLS, -1])
          .arraySync();
      });
    }),
  );
  const colors = variants.flatMap(([variantColors]) => variantColors);
  const numbers = variants.flatMap(([, variantNumbers]) => variantNumbers);
  photo.dispose();

  const bestPlacements = colors
    .map((_, index) => ({
      index,
      score: getPlacementScore(colors[index], numbers[index]),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, NUM_BEST_PLACEMENTS);

  const getLabel = <T>(predictions: number[][][], cell: number, labels: T[]) =>
    labels[
      argMax(
        labels.map((_, label) =>
          bestPlacements.reduce(
            (sum, { index }) => sum + predictions[index][cell][label],
            0,
          ),
        ),
      )
    ];

  const board = Board.build((row, column) => {
    const cell = row * NUM_COLUMNS + column;
    const color = getLabel(colors, cell, colorLabels);
    const value = getLabel(numbers, cell, numberLabels);

    return color === null || value === null ? null : { color, value };
  });

  return { board };
};
