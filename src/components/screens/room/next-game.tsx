import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { CheckIcon } from "lucide-react";
import { Actions } from "@/components/layout/actions";
import { Header } from "@/components/layout/header";
import { Page } from "@/components/layout/page";
import { ObjectivesGrid } from "@/components/screens/public-objectives/objectives-grid";
import { Button } from "@/components/ui/button";
import type { PublicObjectiveName } from "@/game/public-objectives";
import {
  fetchRoom,
  RoomError,
  startRoomGame,
  type RoomState,
} from "@/lib/rooms";
import { REQUIRED_PUBLIC_OBJECTIVES } from "@/stores/game";

export function NextGame({ code }: { code: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomState | null>(null);
  const [selected, setSelected] = useState<PublicObjectiveName[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    fetchRoom(code)
      .then(setRoom)
      .catch(() => setHasFailed(true));
  }, [code]);

  const start = async () => {
    setIsSaving(true);
    setHasFailed(false);

    try {
      const latestRoom = room ?? (await fetchRoom(code));
      await startRoomGame(code, selected, latestRoom.games.at(-1)?.id);
    } catch (error) {
      // When someone else has just started a game, simply show it
      if (!(error instanceof RoomError && error.reason === "outdated")) {
        setHasFailed(true);
        setIsSaving(false);
        return;
      }
    }

    navigate({
      to: "/{-$locale}/room/$code",
      params: { code },
      replace: true,
    });
  };

  const isValid = selected.length === REQUIRED_PUBLIC_OBJECTIVES;

  return (
    <Page>
      <Header>{t("nextGameObjectives")}</Header>
      <ObjectivesGrid
        selected={selected}
        onToggle={(name, isSelected) =>
          setSelected((previous) =>
            isSelected
              ? [...previous, name]
              : previous.filter((other) => other !== name),
          )
        }
      />
      <Actions>
        {hasFailed && (
          <p role="alert" className="text-sm text-destructive text-center">
            {t("roomOffline")}
          </p>
        )}
        <Button
          className="w-full"
          disabled={!isValid || isSaving}
          onClick={start}
        >
          <CheckIcon />
          {isValid
            ? t("startGame")
            : t("objectivesSelectionMessage", {
                count: REQUIRED_PUBLIC_OBJECTIVES,
              })}
        </Button>
        <Button variant="outline" className="w-full" asChild>
          <Link to="/{-$locale}/room/$code" params={{ code }}>
            {t("back")}
          </Link>
        </Button>
      </Actions>
    </Page>
  );
}
