import type { LeaderboardEntry } from "@/game/calculate-score";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { RankBadge } from "./rank-badge";

export function LeaderboardList<T extends LeaderboardEntry>({
  entries,
  getKey,
  renderAction,
}: {
  entries: T[];
  getKey: (entry: T) => string;
  renderAction?: (entry: T) => React.ReactNode;
}) {
  return (
    <ul className="flex flex-col gap-2 max-w-sm mx-auto">
      {entries.map((entry) => (
        <Item key={getKey(entry)} variant="muted" asChild>
          <li>
            <ItemMedia>
              <RankBadge rank={entry.rank} />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{entry.name}</ItemTitle>
            </ItemContent>
            <ItemActions>
              {entry.score}
              {renderAction?.(entry)}
            </ItemActions>
          </li>
        </Item>
      ))}
    </ul>
  );
}
