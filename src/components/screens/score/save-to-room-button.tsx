import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { TrophyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveRoomEntry } from "@/lib/rooms";
import { useGameStore } from "@/stores/game";
import { useRoomStore } from "@/stores/room";
import { PlayerNameDialogTrigger } from "./player-name-dialog-trigger";

export function SaveToRoomButton({
  playerId,
  roomCode,
  score,
}: {
  playerId: string;
  roomCode: string;
  score: number;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const addOwnEntry = useRoomStore((state) => state.addOwnEntry);
  const markPlayerSaved = useGameStore((state) => state.markPlayerSaved);
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const save = async () => {
    const player = useGameStore.getState().players[Number(playerId)];
    if (!player?.name) return;

    setIsSaving(true);
    setHasFailed(false);
    // Reusing the ID updates the score instead of adding another one
    const id = player.roomEntryId ?? crypto.randomUUID();

    try {
      await saveRoomEntry(roomCode, { id, name: player.name, score });
      addOwnEntry(id);
      markPlayerSaved(Number(playerId), id);
      navigate({ to: "/{-$locale}/room/$code", params: { code: roomCode } });
    } catch {
      setHasFailed(true);
      setIsSaving(false);
    }
  };

  return (
    <>
      <PlayerNameDialogTrigger
        playerId={playerId}
        onSubmit={save}
        defaultName=""
      >
        <Button className="w-full" disabled={isSaving}>
          <TrophyIcon />
          {t("saveToRoom", { code: roomCode })}
        </Button>
      </PlayerNameDialogTrigger>
      {hasFailed && (
        <p role="alert" className="text-sm text-destructive text-center">
          {t("roomSaveFailed")}
        </p>
      )}
    </>
  );
}
