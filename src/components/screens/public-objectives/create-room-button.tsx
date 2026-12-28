import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { UsersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createRoom } from "@/lib/rooms";
import { useGameStore } from "@/stores/game";

export function CreateRoomButton({ disabled }: { disabled: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const create = async () => {
    setIsCreating(true);
    setHasFailed(false);

    try {
      const { publicObjectives } = useGameStore.getState();
      const { code } = await createRoom(publicObjectives);
      navigate({
        to: "/{-$locale}/room/$code",
        params: { code },
        replace: true,
      });
    } catch {
      setHasFailed(true);
      setIsCreating(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        className="w-full"
        disabled={disabled || isCreating}
        onClick={create}
      >
        <UsersIcon />
        {t("createRoom")}
      </Button>
      {hasFailed && (
        <p role="alert" className="text-sm text-destructive text-center">
          {t("roomOffline")}
        </p>
      )}
    </>
  );
}
