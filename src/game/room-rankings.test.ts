import { describe, expect, it } from "vitest";
import {
  calculatePlayerStats,
  rankByTotalScore,
  rankByWins,
  rankGame,
  type RoomGame,
} from "./room-rankings";

describe("room rankings", () => {
  const players = ["Ala", "Ola", "Jan"].map((name) => ({ id: name, name }));
  const games: RoomGame[] = [
    { id: "1", results: { Ala: 50, Ola: 40, Jan: 30 } },
    { id: "2", results: { Ala: 41, Ola: 40 } },
    { id: "3", results: { Ala: 10, Ola: 70, Jan: 70 } },
    { id: "4", results: { Jan: 20 } },
  ];
  const stats = calculatePlayerStats(players, games);
  const summarize = (ranking: { name: string; rank: number }[]) =>
    ranking.map(({ name, rank }) => `${rank}. ${name}`);

  it("should rank a single game, sharing places on ties", () => {
    expect(summarize(rankGame(players, games[2]))).toEqual([
      "1. Ola",
      "1. Jan",
      "3. Ala",
    ]);
  });

  it("should skip missed games and not count solo games as wins", () => {
    expect(stats[2]).toMatchObject({
      numGames: 3,
      totalScore: 120,
      averageScore: 40,
      wins: 1,
      averagePlace: 2,
    });
  });

  it("should rank by the total score", () => {
    expect(summarize(rankByTotalScore(stats))).toEqual([
      "1. Ola",
      "2. Jan",
      "3. Ala",
    ]);
  });

  it("should rank by wins and then by the average place", () => {
    expect(summarize(rankByWins(stats))).toEqual([
      "1. Ala",
      "2. Ola",
      "3. Jan",
    ]);
  });

  it("should share the rank when players are fully tied", () => {
    const tied = calculatePlayerStats(players.slice(0, 2), [
      { id: "1", results: { Ala: 5, Ola: 5 } },
    ]);
    expect(rankByWins(tied).map(({ rank }) => rank)).toEqual([1, 1]);
  });
});
