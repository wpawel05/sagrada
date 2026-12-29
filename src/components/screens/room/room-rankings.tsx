import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LeaderboardList } from "@/components/screens/leaderboard/leaderboard-list";
import { Button } from "@/components/ui/button";
import {
  calculatePlayerStats,
  rankByTotalScore,
  rankByWins,
} from "@/game/room-rankings";
import type { RoomState } from "@/lib/rooms";

const rankings = ["points", "wins"] as const;

export function RoomRankings({ room }: { room: RoomState }) {
  const { t, i18n } = useTranslation();
  const [active, setActive] = useState<(typeof rankings)[number]>("points");

  const stats = calculatePlayerStats(room.players, room.games);
  const format = (value: number) =>
    value.toLocaleString(i18n.language, { maximumFractionDigits: 1 });

  const entries =
    active === "points"
      ? rankByTotalScore(stats).map((player) => ({
          ...player,
          score: player.totalScore,
          description: t("pointsDetails", {
            games: player.numGames,
            average: format(player.averageScore),
          }),
        }))
      : rankByWins(stats).map((player) => ({
          ...player,
          score: player.wins,
          description:
            player.averagePlace === null
              ? t("noPlaceYet")
              : t("winsDetails", { place: format(player.averagePlace) }),
        }));

  return (
    <section className="mb-6">
      <h2 className="text-lg font-semibold text-center mb-3">
        {t("overallRanking")}
      </h2>
      <div className="flex gap-2 max-w-sm mx-auto mb-3">
        {rankings.map((name) => (
          <Button
            key={name}
            variant={active === name ? "default" : "outline"}
            className="flex-1"
            aria-pressed={active === name}
            onClick={() => setActive(name)}
          >
            {t(name === "points" ? "rankingByPoints" : "rankingByWins")}
          </Button>
        ))}
      </div>
      <LeaderboardList entries={entries} getKey={({ id }) => id} />
    </section>
  );
}
