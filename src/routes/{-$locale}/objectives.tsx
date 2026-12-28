import { createFileRoute, Navigate } from "@tanstack/react-router";
import { PublicObjectives } from "@/components/screens/public-objectives";
import { useGameStore } from "@/stores/game";

export const Route = createFileRoute("/{-$locale}/objectives")({
  component: RouteComponent,
});

function RouteComponent() {
  const roomCode = useGameStore((state) => state.roomCode);

  // The objectives are shared by the whole room
  if (roomCode) {
    return (
      <Navigate
        to="/{-$locale}/room/$code"
        params={{ code: roomCode }}
        replace
      />
    );
  }

  return <PublicObjectives />;
}
