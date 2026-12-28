import { DurableObject } from "cloudflare:workers";

type Env = { ROOMS: DurableObjectNamespace<Room> };

type Entry = { id: string; name: string; score: number };
type RoomState = { publicObjectives: string[]; entries: Entry[] };

const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 12;
// No lookalikes such as 0/O or 1/I/L
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 5;

export class Room extends DurableObject<Env> {
  async create(publicObjectives: string[]): Promise<boolean> {
    if (await this.read()) {
      return false;
    }

    await this.ctx.storage.put<RoomState>("room", {
      publicObjectives,
      entries: [],
    });
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    return true;
  }

  async read(): Promise<RoomState | null> {
    return (await this.ctx.storage.get<RoomState>("room")) ?? null;
  }

  async putEntry(entry: Entry): Promise<RoomState | "full" | null> {
    const room = await this.read();
    if (!room) {
      return null;
    }

    const index = room.entries.findIndex(({ id }) => id === entry.id);
    if (index >= 0) {
      room.entries[index] = entry;
    } else if (room.entries.length >= MAX_ENTRIES) {
      return "full";
    } else {
      room.entries.push(entry);
    }

    await this.ctx.storage.put("room", room);
    return room;
  }

  async deleteEntry(entryId: string): Promise<RoomState | null> {
    const room = await this.read();
    if (!room) {
      return null;
    }

    room.entries = room.entries.filter(({ id }) => id !== entryId);
    await this.ctx.storage.put("room", room);
    return room;
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

const error = (status: number, message: string) =>
  json({ error: message }, status);

const randomCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint32Array(CODE_LENGTH)),
    (value) => CODE_ALPHABET[value % CODE_ALPHABET.length],
  ).join("");

const readBody = async (request: Request) => {
  const body = await request.json().catch(() => null);
  return (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
};

const isObjectives = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length === 3 &&
  new Set(value).size === 3 &&
  value.every((name) => typeof name === "string" && /^\w{1,40}$/.test(name));

async function handleApi(request: Request, env: Env): Promise<Response> {
  const [, , resource, code, sub, entryId] = new URL(
    request.url,
  ).pathname.split("/");
  const { method } = request;

  if (resource !== "rooms") {
    return error(404, "not_found");
  }

  if (!code) {
    if (method !== "POST") {
      return error(405, "method_not_allowed");
    }

    const { publicObjectives } = await readBody(request);
    if (!isObjectives(publicObjectives)) {
      return error(400, "invalid_objectives");
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const newCode = randomCode();
      if (await env.ROOMS.getByName(newCode).create(publicObjectives)) {
        return json({ code: newCode }, 201);
      }
    }
    return error(503, "no_free_code");
  }

  if (!new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`).test(code)) {
    return error(404, "room_not_found");
  }
  const room = env.ROOMS.getByName(code);

  if (!sub && method === "GET") {
    const state = await room.read();
    return state ? json(state) : error(404, "room_not_found");
  }

  if (sub === "entries" && /^[\w-]{8,64}$/.test(entryId ?? "")) {
    if (method === "PUT") {
      const { name, score } = await readBody(request);
      const trimmedName = typeof name === "string" ? name.trim() : "";
      if (
        !trimmedName ||
        trimmedName.length > 40 ||
        !Number.isInteger(score) ||
        Math.abs(score as number) > 1000
      ) {
        return error(400, "invalid_entry");
      }

      const state = await room.putEntry({
        id: entryId,
        name: trimmedName,
        score: score as number,
      });
      if (state === "full") {
        return error(409, "room_full");
      }
      return state ? json(state) : error(404, "room_not_found");
    }

    if (method === "DELETE") {
      const state = await room.deleteEntry(entryId);
      return state ? json(state) : error(404, "room_not_found");
    }
  }

  return error(404, "not_found");
}

export default {
  fetch: (request, env) => handleApi(request, env),
} satisfies ExportedHandler<Env>;
