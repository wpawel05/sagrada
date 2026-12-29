import { ObjectivesGrid } from "./objectives-grid";
import { REQUIRED_PUBLIC_OBJECTIVES, useGameStore } from "@/stores/game";
import { Page } from "@/components/layout/page";
import { Header } from "@/components/layout/header";
import { useTranslation } from "react-i18next";
import { Actions } from "@/components/layout/actions";
import { DisablableButtonLink } from "@/components/disablable-button-link";
import { CreateRoomButton } from "./create-room-button";
import { CheckIcon } from "lucide-react";

export function PublicObjectives() {
  const selectedObjectives = useGameStore((state) => state.publicObjectives);
  const togglePublicObjective = useGameStore(
    (store) => store.togglePublicObjective,
  );

  const isValid = selectedObjectives.length === REQUIRED_PUBLIC_OBJECTIVES;

  const { t } = useTranslation();

  return (
    <Page>
      <Header>{t("selectPublicObjectives")}</Header>
      <ObjectivesGrid
        selected={selectedObjectives}
        onToggle={togglePublicObjective}
      />
      <Actions>
        <DisablableButtonLink
          variant="default"
          className="w-full"
          to="/{-$locale}/player/$id/scan"
          params={{ id: "0" }}
          disabled={!isValid}
          disabledText={t("objectivesSelectionMessage", {
            count: REQUIRED_PUBLIC_OBJECTIVES,
          })}
        >
          <CheckIcon />
          {t("continue")}
        </DisablableButtonLink>
        <CreateRoomButton disabled={!isValid} />
      </Actions>
    </Page>
  );
}
