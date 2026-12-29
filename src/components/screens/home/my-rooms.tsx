import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { fetchMyRooms, type RoomSummary } from "@/lib/rooms";

export function MyRooms() {
  const { t, i18n } = useTranslation();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);

  useEffect(() => {
    fetchMyRooms()
      .then(({ rooms }) => setRooms(rooms))
      // The list is optional, for example when offline
      .catch(() => {});
  }, []);

  if (rooms.length === 0) {
    return null;
  }

  return (
    <section className="mb-6">
      <h2 className="text-xl font-semibold mb-3">{t("myRooms")}</h2>
      <ul className="flex flex-col gap-2">
        {rooms.map(({ code, players, numGames, updatedAt }) => (
          <li key={code}>
            <Item variant="muted" asChild>
              <Link to="/{-$locale}/room/$code" params={{ code }}>
                <ItemContent>
                  <ItemTitle>{players.join(", ") || code}</ItemTitle>
                  <ItemDescription>
                    {t("roomSummary", {
                      code,
                      games: numGames,
                      date: new Date(updatedAt).toLocaleDateString(
                        i18n.language,
                      ),
                    })}
                  </ItemDescription>
                </ItemContent>
              </Link>
            </Item>
          </li>
        ))}
      </ul>
    </section>
  );
}
