import { describe, expect, it } from "vitest";
import type { Color } from "./types";
import { Board } from "./types";
import { blankPenalty, colorFocusFactory } from "./scoring-rules";
import { R, G, B, Y, P } from "./test-utils";

describe("scoring rules", () => {
  const board = new Board([
    [G(6), P(5), B(1), R(6), Y(5)],
    [Y(5), R(6), P(5), B(2), G(1)],
    [R(4), null, Y(1), P(6), null],
    [Y(6), R(2), B(5), null, Y(3)],
  ]);

  describe("blank penalty", () => {
    it("should return the correct score for a given board", () => {
      const scoring = blankPenalty(board);
      expect(scoring.score).toBe(-3);
      expect(scoring.calculation).toBe("3 × (-1)");
      expect(scoring.mask).toEqual([
        [false, false, false, false, false],
        [false, false, false, false, false],
        [false, true, false, false, true],
        [false, false, false, true, false],
      ]);
    });
  });

  describe("color focus", () => {
    it.each([
      ["red", 12],
      ["green", 6],
      ["blue", 9],
      ["yellow", 15],
      ["purple", 9],
    ] as [Color, number][])(
      "should return the correct %s score for a given board",
      (color, expectedScore) => {
        const scoring = colorFocusFactory(color)(board);
        expect(scoring.score).toBe(expectedScore);
      },
    );
  });
});
