import { NUM_COLUMNS, NUM_ROWS } from "@/game/types";

const PREVIEW_ASPECT_RATIO = 5 / 4;
// Makes users hold the phone higher, so that fewer sides of the dice are visible
export const PREVIEW_ZOOM = 1.6;

export type GridCoordinates = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cellSize: number;
  width: number;
  height: number;
};

export const getGridCoordinates = (
  videoWidth: number,
  videoHeight: number,
): GridCoordinates => {
  // The preview crops the video to 5:4
  const visibleWidth = Math.min(videoWidth, videoHeight * PREVIEW_ASPECT_RATIO);
  const cellSize = Math.round(
    (0.8 * visibleWidth) / PREVIEW_ZOOM / NUM_COLUMNS,
  );
  const width = cellSize * NUM_COLUMNS;
  const left = (videoWidth - width) / 2;
  const right = left + width;
  const height = cellSize * NUM_ROWS;
  const top = (videoHeight - height) / 2;
  const bottom = top + height;

  return { left, right, top, bottom, cellSize, width, height };
};
