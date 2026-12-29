import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import {
  DicesIcon,
  LogOutIcon,
  PlusIcon,
  QrCodeIcon,
  Share2Icon,
  Trash2Icon,
} from "lucide-react";
import { Actions } from "@/components/layout/actions";
import { Header } from "@/components/layout/header";
import { Page } from "@/components/layout/page";
import { HelpText } from "@/components/help-text";
import { Button } from "@/components/ui/button";
import {
  deleteRoomGame,
  deleteRoomResult,
  fetchRoom,
  RoomError,
  type RoomState,
} from "@/lib/rooms";
import { useGameStore } from "@/stores/game";
import { GameResults } from "./game-results";
import { RoomRankings } from "./room-rankings";

const REFRESH_INTERVAL_MS = 3000;

export function Room({ code }: { code: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const joinGame = useGameStore((state) => state.joinRoomGame);
  const nextRoomPlayer = useGameStore((state) => state.nextRoomPlayer);
  const resetStore = useGameStore((state) => state.resetStore);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [error, setError] = useState<"notFound" | "offline" | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [isLinkCopied, setIsLinkCopied] = useState(false);

  const showRoom = useCallback(
    (newRoom: RoomState) => {
      const game = newRoom.games.at(-1);
      joinGame(code, game?.id, game?.publicObjectives ?? []);
      setRoom(newRoom);
      setError(null);
    },
    [code, joinGame],
  );

  const showError = (error: unknown) => {
    const isGone = error instanceof RoomError && error.status === 404;
    setError(isGone ? "notFound" : "offline");
  };

  const refresh = useCallback(
    () => fetchRoom(code).then(showRoom).catch(showError),
    [code, showRoom],
  );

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

  const removeResult = (gameId: string, playerId: string) =>
    deleteRoomResult(code, gameId, playerId).then(showRoom).catch(showError);

  const removeGame = (gameId: string, number: number) => {
    if (window.confirm(t("removeGameConfirmation", { number }))) {
      deleteRoomGame(code, gameId).then(showRoom).catch(showError);
    }
  };

  const addBoard = () => {
    navigate({
      to: "/{-$locale}/player/$id/scan",
      params: { id: nextRoomPlayer().toString() },
    });
  };

  const isNotFound = error === "notFound";
  const isShown = room !== null && !isNotFound;
  const games = room?.games ?? [];
  const currentGame = games.at(-1);
  const hasCurrentResults =
    currentGame !== undefined && Object.keys(currentGame.results).length > 0;
  const isNewRoom = room?.players.length === 0;
  const pastGames = games
    .map((game, index) => ({ game, number: index + 1 }))
    .slice(0, -1)
    .reverse();

  return (
    <Page>
      <Header>{t("room", { code })}</Header>

      {error && (
        <p role="alert" className="text-sm text-destructive text-center mb-4">
          {t(isNotFound ? "roomNotFound" : "roomOffline")}
        </p>
      )}

      {isShown && (
        <>
          <div className="flex flex-col items-center gap-3 mb-6">
            {(isInviting || isNewRoom) && (
              <div className="rounded-xl bg-white p-3">
                <QRCodeSVG value={inviteUrl} size={148} title={inviteUrl} />
              </div>
            )}
            <div className="flex gap-2">
              {!isNewRoom && (
                <Button
                  variant="outline"
                  aria-expanded={isInviting}
                  onClick={() => setIsInviting(!isInviting)}
                >
                  <QrCodeIcon />
                  {t("qrCode")}
                </Button>
              )}
              <Button variant="outline" onClick={share}>
                <Share2Icon />
                {t(isLinkCopied ? "linkCopied" : "invitePlayers")}
              </Button>
            </div>
          </div>

          {currentGame && (
            <section className="mb-6">
              <h2 className="text-lg font-semibold text-center">
                {t("gameNumber", { number: games.length })}
              </h2>
              <GameResults
                room={room}
                game={currentGame}
                onRemoveResult={removeResult}
              />
              {!hasCurrentResults && (
                <HelpText>{t(isNewRoom ? "roomEmpty" : "gameEmpty")}</HelpText>
              )}
              <Actions>
                <Button className="w-full" onClick={addBoard}>
                  <PlusIcon />
                  {t("addBoardToRoom")}
                </Button>
                {!hasCurrentResults && games.length > 1 && (
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => removeGame(currentGame.id, games.length)}
                  >
                    <Trash2Icon />
                    {t("cancelGame")}
                  </Button>
                )}
              </Actions>
            </section>
          )}

          {(hasCurrentResults || !currentGame) && (
            <Actions>
              <Button variant="outline" className="w-full" asChild>
                <Link to="/{-$locale}/room/$code/next" params={{ code }}>
                  <DicesIcon />
                  {t("nextGame")}
                </Link>
              </Button>
            </Actions>
          )}

          {!isNewRoom && games.length > 1 && <RoomRankings room={room} />}

          {pastGames.length > 0 && (
            <section className="max-w-sm mx-auto mb-6">
              <h2 className="text-lg font-semibold text-center mb-3">
                {t("pastGames")}
              </h2>
              {pastGames.map(({ game, number }) => (
                <details key={game.id} className="border-b py-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    {t("gameNumber", { number })} ·{" "}
                    {new Date(game.createdAt).toLocaleDateString(i18n.language)}
                  </summary>
                  <div className="pt-3">
                    <GameResults
                      room={room}
                      game={game}
                      onRemoveResult={removeResult}
                    />
                    <Button
                      variant="ghost"
                      className="w-full mt-2"
                      onClick={() => removeGame(game.id, number)}
                    >
                      <Trash2Icon />
                      {t("removeGame")}
                    </Button>
                  </div>
                </details>
              ))}
            </section>
          )}
        </>
      )}

      <Actions>
        <Button variant="outline" className="w-full" asChild>
          <Link to="/{-$locale}" onClick={resetStore}>
            <LogOutIcon />
            {t("leaveRoom")}
          </Link>
        </Button>
        {isShown && <HelpText>{t("roomRemembered")}</HelpText>}
      </Actions>
    </Page>
  );
}
