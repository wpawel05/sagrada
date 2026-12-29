import { createFileRoute } from "@tanstack/react-router";
import { NextGame } from "@/components/screens/room/next-game";
import { normalizeRoomCode } from "@/lib/rooms";

export const Route = createFileRoute("/{-$locale}/room/$code/next")({
  component: RouteComponent,
});

function RouteComponent() {
  return <NextGame code={normalizeRoomCode(Route.useParams().code)} />;
}
