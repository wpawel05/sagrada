import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import { PlusIcon, RefreshCcwIcon, Share2Icon, XIcon } from "lucide-react";
import { Actions } from "@/components/layout/actions";
import { Header } from "@/components/layout/header";
import { Page } from "@/components/layout/page";
import { HelpText } from "@/components/help-text";
import { Button } from "@/components/ui/button";
import { LeaderboardList } from "@/components/screens/leaderboard/leaderboard-list";
import { rankScores } from "@/game/calculate-score";
import {
  deleteRoomEntry,
  fetchRoom,
  RoomError,
  type RoomState,
} from "@/lib/rooms";
import { useGameStore } from "@/stores/game";
import { useRoomStore } from "@/stores/room";

const REFRESH_INTERVAL_MS = 3000;

export function Room({ code }: { code: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const joinRoom = useGameStore((state) => state.joinRoom);
  const nextRoomPlayer = useGameStore((state) => state.nextRoomPlayer);
  const resetStore = useGameStore((state) => state.resetStore);
  const setLastCode = useRoomStore((state) => state.setLastCode);
  const ownEntryIds = useRoomStore((state) => state.ownEntryIds);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [error, setError] = useState<"notFound" | "offline" | null>(null);
  const [isLinkCopied, setIsLinkCopied] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const newRoom = await fetchRoom(code);
      joinRoom(code, newRoom.publicObjectives);
      setLastCode(code);
      setRoom(newRoom);
      setError(null);
    } catch (error) {
      const isGone = error instanceof RoomError && error.status === 404;
      setError(isGone ? "notFound" : "offline");
    }
  }, [code, joinRoom, setLastCode]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };

    refreshIfVisible();
    const interval = setInterval(refreshIfVisible, REFRESH_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [refresh]);

  const inviteUrl = `${location.origin}/room/${code}`;

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: t("roomInvitation", { code }),
          url: inviteUrl,
        });
      } else {
        await navigator.clipboard.writeText(inviteUrl);
        setIsLinkCopied(true);
      }
    } catch {
      // The user closed the share sheet
    }
  };

  const removeEntry = async (id: string) => {
    try {
      setRoom(await deleteRoomEntry(code, id));
    } catch {
      setError("offline");
    }
  };

  const addBoard = () => {
    navigate({
      to: "/{-$locale}/player/$id/scan",
      params: { id: nextRoomPlayer().toString() },
    });
  };

  const isNotFound = error === "notFound";

  return (
    <Page>
      <Header>{t("room", { code })}</Header>

      {error && (
        <p role="alert" className="text-sm text-destructive text-center mb-4">
          {t(isNotFound ? "roomNotFound" : "roomOffline")}
        </p>
      )}

      {room && !isNotFound && (
        <>
          <div className="flex flex-col items-center gap-3 mb-6">
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={inviteUrl} size={148} title={inviteUrl} />
            </div>
            <Button variant="outline" onClick={share}>
              <Share2Icon />
              {t(isLinkCopied ? "linkCopied" : "invitePlayers")}
            </Button>
          </div>

          {room.entries.length > 0 ? (
            <LeaderboardList
              entries={rankScores(room.entries)}
              getKey={(entry) => entry.id}
              renderAction={(entry) =>
                ownEntryIds.includes(entry.id) && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("removeScore", { name: entry.name })}
                    onClick={() => removeEntry(entry.id)}
                  >
                    <XIcon />
                  </Button>
                )
              }
            />
          ) : (
            <HelpText>{t("roomEmpty")}</HelpText>
          )}
        </>
      )}

      <Actions>
        {room && !isNotFound && (
          <Button className="w-full" onClick={addBoard}>
            <PlusIcon />
            {t("addBoardToRoom")}
          </Button>
        )}
        <Button variant="outline" className="w-full" asChild>
          <Link to="/{-$locale}/objectives" onClick={resetStore}>
            <RefreshCcwIcon />
            {t("newGame")}
          </Link>
        </Button>
      </Actions>
    </Page>
  );
}
