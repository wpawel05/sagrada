import { useTranslation } from "react-i18next";
import { XIcon } from "lucide-react";
import { LeaderboardList } from "@/components/screens/leaderboard/leaderboard-list";
import { Button } from "@/components/ui/button";
import { rankGame } from "@/game/room-rankings";
import type { RoomState } from "@/lib/rooms";

export function GameResults({
  room,
  game,
  onRemoveResult,
}: {
  room: RoomState;
  game: RoomState["games"][number];
  onRemoveResult: (gameId: string, playerId: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <>
      <p className="text-sm text-muted-foreground text-center mb-3">
        {game.publicObjectives
          .map((name) => t(`${name}.name`, { ns: "publicObjectives" }))
          .join(" · ")}
      </p>
      <LeaderboardList
        entries={rankGame(room.players, game)}
        getKey={({ id }) => id}
        renderAction={({ id, name }) => (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("removeScore", { name })}
            onClick={() => {
              if (window.confirm(t("removeScoreConfirmation", { name }))) {
                onRemoveResult(game.id, id);
              }
            }}
          >
            <XIcon />
          </Button>
        )}
      />
    </>
  );
}
