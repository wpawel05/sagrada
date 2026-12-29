import { rankScores } from "./calculate-score";

export type RoomPlayer = { id: string; name: string };
export type RoomGame = { id: string; results: Record<string, number> };

export type PlayerStats = RoomPlayer & {
  numGames: number;
  totalScore: number;
  averageScore: number;
  wins: number;
  // Null until the player takes part in a game with someone else
  averagePlace: number | null;
};

export function rankGame(players: RoomPlayer[], game: RoomGame) {
  return rankScores(
    players
      .filter(({ id }) => id in game.results)
      .map((player) => ({ ...player, score: game.results[player.id] })),
  );
}

export function calculatePlayerStats(
  players: RoomPlayer[],
  games: RoomGame[],
): PlayerStats[] {
  const rankings = games.map((game) => rankGame(players, game));

  return players.map((player) => {
    const scores = games
      .filter((game) => player.id in game.results)
      .map((game) => game.results[player.id]);
    // There is nobody to win against in a single-player game
    const places = rankings
      .filter((ranking) => ranking.length > 1)
      .flatMap((ranking) => ranking.filter(({ id }) => id === player.id))
      .map(({ rank }) => rank);
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

    return {
      ...player,
      numGames: scores.length,
      totalScore: sum(scores),
      averageScore: scores.length ? sum(scores) / scores.length : 0,
      wins: places.filter((place) => place === 1).length,
      averagePlace: places.length ? sum(places) / places.length : null,
    };
  });
}

function rankBy(
  stats: PlayerStats[],
  compare: (a: PlayerStats, b: PlayerStats) => number,
) {
  const sorted = [...stats].sort(compare);

  return sorted.map((player) => ({
    ...player,
    // Tied players share the rank
    rank: sorted.findIndex((other) => compare(other, player) === 0) + 1,
  }));
}

export const rankByTotalScore = (stats: PlayerStats[]) =>
  rankBy(stats, (a, b) => b.totalScore - a.totalScore);

export const rankByWins = (stats: PlayerStats[]) =>
  rankBy(
    stats,
    (a, b) =>
      b.wins - a.wins ||
      (a.averagePlace ?? Number.MAX_VALUE) -
        (b.averagePlace ?? Number.MAX_VALUE),
  );
