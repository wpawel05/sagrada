import {
  publicObjectiveNames,
  type PublicObjectiveName,
} from "@/game/public-objectives";
import type { RoomGame, RoomPlayer } from "@/game/room-rankings";

export type RoomState = {
  players: RoomPlayer[];
  games: (RoomGame & {
    publicObjectives: PublicObjectiveName[];
    createdAt: number;
  })[];
};

export type RoomSummary = {
  code: string;
  players: string[];
  numGames: number;
  updatedAt: number;
};

export class RoomError extends Error {
  status: number;
  reason?: string;

  constructor(status: number, reason?: string) {
    super(`Room request failed (${status}, ${reason})`);
    this.status = status;
    this.reason = reason;
  }
}

async function request<T>(path: string, method = "GET", body?: unknown) {
  const response = await fetch(`/api/rooms${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    throw new RoomError(response.status, error);
  }

  return (await response.json()) as T;
}

export const normalizeRoomCode = (code: string) =>
  code.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const createRoom = (publicObjectives: PublicObjectiveName[]) =>
  request<{ code: string }>("", "POST", { publicObjectives });

export const fetchMyRooms = () => request<{ rooms: RoomSummary[] }>("/mine");

export const fetchRoom = async (code: string) => {
  const room = await request<RoomState>(`/${code}`);
  const known = new Set<string>(publicObjectiveNames);

  if (
    !room.games.every((game) =>
      game.publicObjectives.every((name) => known.has(name)),
    )
  ) {
    throw new Error("Unknown objectives, the app is probably outdated");
  }

  return room;
};

export const startRoomGame = (
  code: string,
  publicObjectives: PublicObjectiveName[],
  after?: string,
) => request<RoomState>(`/${code}/games`, "POST", { publicObjectives, after });

export const deleteRoomGame = (code: string, gameId: string) =>
  request<RoomState>(`/${code}/games/${gameId}`, "DELETE");

export const saveRoomResult = (
  code: string,
  gameId: string,
  player: { id: string; name?: string },
  score: number,
) =>
  request<RoomState>(`/${code}/games/${gameId}/results/${player.id}`, "PUT", {
    name: player.name,
    score,
  });

export const deleteRoomResult = (
  code: string,
  gameId: string,
  playerId: string,
) =>
  request<RoomState>(`/${code}/games/${gameId}/results/${playerId}`, "DELETE");
