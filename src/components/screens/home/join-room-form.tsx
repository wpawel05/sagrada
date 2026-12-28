import { useId, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeRoomCode } from "@/lib/rooms";
import { useRoomStore } from "@/stores/room";

export function JoinRoomForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const inputId = useId();
  const [code, setCode] = useState(useRoomStore.getState().lastCode);

  return (
    <form
      className="mb-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (code) {
          navigate({ to: "/{-$locale}/room/$code", params: { code } });
        }
      }}
    >
      <Label htmlFor={inputId} className="mb-2">
        {t("joinRoomLabel")}
      </Label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          value={code}
          onChange={(event) => setCode(normalizeRoomCode(event.target.value))}
          placeholder="ABC23"
          maxLength={5}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="tracking-widest"
        />
        <Button type="submit" variant="outline" disabled={code.length !== 5}>
          {t("joinRoom")}
        </Button>
      </div>
    </form>
  );
}
