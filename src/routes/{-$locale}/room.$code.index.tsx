import { createFileRoute } from "@tanstack/react-router";
import { Room } from "@/components/screens/room";
import { normalizeRoomCode } from "@/lib/rooms";

export const Route = createFileRoute("/{-$locale}/room/$code/")({
  component: RouteComponent,
});

function RouteComponent() {
  const code = normalizeRoomCode(Route.useParams().code);

  return <Room key={code} code={code} />;
}
