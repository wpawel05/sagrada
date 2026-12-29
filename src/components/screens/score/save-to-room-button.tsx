import { useId, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { CheckIcon, TrophyIcon, UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  fetchRoom,
  RoomError,
  saveRoomResult,
  type RoomState,
} from "@/lib/rooms";
import { useGameStore } from "@/stores/game";

const getErrorKey = (error: unknown) => {
  const reason = error instanceof RoomError ? error.reason : undefined;

  switch (reason) {
    case "name_taken":
      return "playerAlreadyScored";
    case "room_full":
      return "roomFull";
    case "not_found":
      return "gameRemoved";
    default:
      return "roomSaveFailed";
  }
};

export function SaveToRoomButton({
  playerId,
  roomCode,
  gameId,
  score,
}: {
  playerId: string;
  roomCode: string;
  gameId: string;
  score: number;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const inputId = useId();
  const savedPlayerId = useGameStore(
    (state) => state.players[Number(playerId)]?.roomPlayerId,
  );
  const markPlayerSaved = useGameStore((state) => state.markPlayerSaved);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [name, setName] = useState("");
  // Kept between attempts, so that a retry does not add another player
  const [newPlayerId] = useState(() => crypto.randomUUID());
  const [isSaving, setIsSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<ReturnType<
    typeof getErrorKey
  > | null>(null);

  const results = room?.games.find(({ id }) => id === gameId)?.results ?? {};
  const availablePlayers = (room?.players ?? []).filter(
    ({ id }) => id === savedPlayerId || !(id in results),
  );

  const loadPlayers = (isOpen: boolean) => {
    if (isOpen) {
      setErrorKey(null);
      fetchRoom(roomCode)
        .then(setRoom)
        .catch(() => setErrorKey("roomSaveFailed"));
    }
  };

  const save = async (player: { id: string; name?: string }) => {
    setIsSaving(true);
    setErrorKey(null);

    try {
      const newRoom = await saveRoomResult(roomCode, gameId, player, score);
      const key = player.name?.toLocaleLowerCase();
      const savedPlayer = newRoom.players.find(
        ({ id, name }) => id === player.id || name.toLocaleLowerCase() === key,
      );
      markPlayerSaved(Number(playerId), savedPlayer?.id ?? player.id);
      navigate({ to: "/{-$locale}/room/$code", params: { code: roomCode } });
    } catch (error) {
      setErrorKey(getErrorKey(error));
      setIsSaving(false);
    }
  };

  return (
    <Dialog onOpenChange={loadPlayers}>
      <DialogTrigger asChild>
        <Button className="w-full">
          <TrophyIcon />
          {t("saveToRoom", { code: roomCode })}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t("whoseScoreWasThis")}</DialogTitle>
          <DialogDescription>
            {t(availablePlayers.length > 0 ? "pickPlayer" : "enterNewPlayer")}
          </DialogDescription>
        </DialogHeader>

        {availablePlayers.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {availablePlayers.map((player) => (
              <Button
                key={player.id}
                variant="outline"
                disabled={isSaving}
                onClick={() => save({ id: player.id })}
              >
                <UserIcon />
                {player.name}
              </Button>
            ))}
          </div>
        )}

        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) {
              save({ id: newPlayerId, name: name.trim() });
            }
          }}
        >
          <Label htmlFor={inputId}>{t("newPlayerName")}</Label>
          <div className="flex gap-2">
            <Input
              id={inputId}
              value={name}
              maxLength={40}
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" disabled={isSaving || !name.trim()}>
              <CheckIcon />
              {t("ok")}
            </Button>
          </div>
        </form>

        {errorKey && (
          <p role="alert" className="text-sm text-destructive">
            {t(errorKey)}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
