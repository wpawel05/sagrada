import {
  publicObjectiveNames,
  type PublicObjectiveName,
} from "@/game/public-objectives";

export type RoomEntry = { id: string; name: string; score: number };
export type RoomState = {
  publicObjectives: PublicObjectiveName[];
  entries: RoomEntry[];
};

export class RoomError extends Error {
  status: number;

  constructor(status: number) {
    super(`Room request failed (${status})`);
    this.status = status;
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
    throw new RoomError(response.status);
  }

  return (await response.json()) as T;
}

export const normalizeRoomCode = (code: string) =>
  code.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const createRoom = (publicObjectives: PublicObjectiveName[]) =>
  request<{ code: string }>("", "POST", { publicObjectives });

export const fetchRoom = async (code: string) => {
  const room = await request<RoomState>(`/${code}`);
  const known = new Set<string>(publicObjectiveNames);

  if (!room.publicObjectives.every((name) => known.has(name))) {
    throw new Error("Unknown objectives, the app is probably outdated");
  }

  return room;
};

export const saveRoomEntry = (code: string, { id, name, score }: RoomEntry) =>
  request<RoomState>(`/${code}/entries/${id}`, "PUT", { name, score });

export const deleteRoomEntry = (code: string, id: string) =>
  request<RoomState>(`/${code}/entries/${id}`, "DELETE");
