import { Page } from "@/components/layout/page";
import { Header } from "@/components/layout/header";
import { useTranslation } from "react-i18next";
import { useLeaderboard } from "@/lib/scoring";
import { LeaderboardList } from "./leaderboard-list";
import { Actions } from "@/components/layout/actions";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { useGameStore } from "@/stores/game";
import { RefreshCcwIcon } from "lucide-react";

export function Leaderboard() {
  const { t } = useTranslation();

  const leaderboard = useLeaderboard();
  const resetStore = useGameStore((state) => state.resetStore);

  return (
    <Page>
      <Header>{t("leaderboard")}</Header>
      <LeaderboardList entries={leaderboard} getKey={(entry) => entry.name} />
      <Actions>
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
