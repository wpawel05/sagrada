import { DurableObject } from "cloudflare:workers";

type Env = { ROOMS: DurableObjectNamespace<Room> };

type Game = {
  id: string;
  publicObjectives: string[];
  createdAt: number;
  // Scores by player ID
  results: Record<string, number>;
};
type RoomState = {
  players: { id: string; name: string }[];
  games: Game[];
  updatedAt: number;
};
type Failure = "not_found" | "room_full" | "name_taken" | "outdated";
type Outcome =
  | { ok: true; room: RoomState }
  | { ok: false; reason: Failure; room?: RoomState };

const STORAGE_KEY = "room-v2";
const DAY_MS = 24 * 60 * 60 * 1000;
const ROOM_TTL_MS = 365 * DAY_MS;
const MAX_PLAYERS = 12;
const MAX_GAMES = 500;
// No lookalikes such as 0/O or 1/I/L
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 5;
const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

const COOKIE_NAME = "rooms";
const COOKIE_MAX_AGE_S = 400 * 24 * 60 * 60;
const MAX_REMEMBERED_ROOMS = 8;

const createGame = (publicObjectives: string[]): Game => ({
  id: crypto.randomUUID(),
  publicObjectives,
  createdAt: Date.now(),
  results: {},
});

export class Room extends DurableObject<Env> {
  async create(publicObjectives: string[]): Promise<boolean> {
    if (await this.read()) {
      return false;
    }

    await this.save({
      players: [],
      games: [createGame(publicObjectives)],
      updatedAt: 0,
    });
    return true;
  }

  async read(): Promise<RoomState | null> {
    return (await this.ctx.storage.get<RoomState>(STORAGE_KEY)) ?? null;
  }

  // `after` guards against two people starting the next game at once
  async startGame(publicObjectives: string[], after: string | null) {
    return this.update((room) => {
      if ((room.games.at(-1)?.id ?? null) !== after) {
        return "outdated";
      }
      if (room.games.length >= MAX_GAMES) {
        return "room_full";
      }
      room.games.push(createGame(publicObjectives));
    });
  }

  async deleteGame(gameId: string) {
    return this.update((room) => {
      room.games = room.games.filter(({ id }) => id !== gameId);
    });
  }

  async putResult(
    gameId: string,
    playerId: string,
    name: string | null,
    score: number,
  ) {
    return this.update((room) => {
      const game = room.games.find(({ id }) => id === gameId);
      if (!game) {
        return "not_found";
      }

      let player = room.players.find(({ id }) => id === playerId);
      if (!player && name) {
        const key = name.toLocaleLowerCase();
        player = room.players.find(
          (other) => other.name.toLocaleLowerCase() === key,
        );
        if (player && player.id in game.results) {
          return "name_taken";
        }
        if (!player) {
          if (room.players.length >= MAX_PLAYERS) {
            return "room_full";
          }
          player = { id: playerId, name };
          room.players.push(player);
        }
      }
      if (!player) {
        return "not_found";
      }

      game.results[player.id] = score;
    });
  }

  async deleteResult(gameId: string, playerId: string) {
    return this.update((room) => {
      delete room.games.find(({ id }) => id === gameId)?.results[playerId];
    });
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }

  private async update(
    change: (room: RoomState) => Failure | void,
  ): Promise<Outcome> {
    const room = await this.read();
    if (!room) {
      return { ok: false, reason: "not_found" };
    }

    const reason = change(room);
    if (reason) {
      return { ok: false, reason };
    }

    // Forget players left without any results
    room.players = room.players.filter(({ id }) =>
      room.games.some((game) => id in game.results),
    );
    await this.save(room);
    return { ok: true, room };
  }

  private async save(room: RoomState) {
    room.updatedAt = Date.now();
    await this.ctx.storage.put(STORAGE_KEY, room);
    await this.ctx.storage.setAlarm(room.updatedAt + ROOM_TTL_MS);
  }
}

const json = (data: unknown, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });

const error = (status: number, message: string) =>
  json({ error: message }, status);

const failureStatus: Record<Failure, number> = {
  not_found: 404,
  room_full: 409,
  name_taken: 409,
  outdated: 409,
};

const respond = (outcome: Outcome) =>
  outcome.ok
    ? json(outcome.room)
    : error(failureStatus[outcome.reason], outcome.reason);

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

const isId = (value: unknown): value is string =>
  typeof value === "string" && /^[\w-]{8,64}$/.test(value);

// Safari clears script-writable storage after a week, but not server cookies
const getRememberedRooms = (request: Request) => {
  const cookie = (request.headers.get("Cookie") ?? "")
    .split(/;\s*/)
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));

  return (cookie?.slice(COOKIE_NAME.length + 1).split(".") ?? [])
    .filter((code) => CODE_PATTERN.test(code))
    .slice(0, MAX_REMEMBERED_ROOMS);
};

const rememberRooms = (codes: string[]) => ({
  "Set-Cookie": `${COOKIE_NAME}=${codes.slice(0, MAX_REMEMBERED_ROOMS).join(".")}; Path=/api/rooms; Max-Age=${COOKIE_MAX_AGE_S}; HttpOnly; Secure; SameSite=Lax`,
});

async function listRememberedRooms(request: Request, env: Env) {
  const rooms = await Promise.all(
    getRememberedRooms(request).map(async (code) => {
      const room = await env.ROOMS.getByName(code).read();
      return (
        room && {
          code,
          players: room.players.map(({ name }) => name),
          numGames: room.games.length,
          updatedAt: room.updatedAt,
        }
      );
    }),
  );

  return json({
    rooms: rooms
      .filter((room) => room !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt),
  });
}

async function createRoom(request: Request, env: Env) {
  const { publicObjectives } = await readBody(request);
  if (!isObjectives(publicObjectives)) {
    return error(400, "invalid_objectives");
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    if (await env.ROOMS.getByName(code).create(publicObjectives)) {
      return json({ code }, 201);
    }
  }
  return error(503, "no_free_code");
}

async function handleApi(request: Request, env: Env): Promise<Response> {
  const [resource, code, games, gameId, results, playerId, ...rest] = new URL(
    request.url,
  ).pathname
    .split("/")
    .slice(2);
  const { method } = request;

  if (resource !== "rooms" || rest.length > 0) {
    return error(404, "not_found");
  }
  if (!code) {
    return method === "POST"
      ? createRoom(request, env)
      : error(405, "method_not_allowed");
  }
  if (code === "mine" && method === "GET") {
    return listRememberedRooms(request, env);
  }
  if (!CODE_PATTERN.test(code)) {
    return error(404, "not_found");
  }

  const room = env.ROOMS.getByName(code);

  if (!games && method === "GET") {
    const state = await room.read();
    if (!state) {
      return error(404, "not_found");
    }

    const otherRooms = getRememberedRooms(request).filter(
      (otherCode) => otherCode !== code,
    );
    return json(state, 200, rememberRooms([code, ...otherRooms]));
  }

  if (games !== "games") {
    return error(404, "not_found");
  }

  if (!gameId && method === "POST") {
    const { publicObjectives, after } = await readBody(request);
    return isObjectives(publicObjectives)
      ? respond(
          await room.startGame(publicObjectives, isId(after) ? after : null),
        )
      : error(400, "invalid_objectives");
  }

  if (!isId(gameId)) {
    return error(404, "not_found");
  }
  if (!results && method === "DELETE") {
    return respond(await room.deleteGame(gameId));
  }

  if (results === "results" && isId(playerId)) {
    if (method === "PUT") {
      const { name, score } = await readBody(request);
      const trimmedName = typeof name === "string" ? name.trim() : "";
      if (
        trimmedName.length > 40 ||
        typeof score !== "number" ||
        !Number.isInteger(score) ||
        Math.abs(score) > 1000
      ) {
        return error(400, "invalid_result");
      }

      return respond(
        await room.putResult(gameId, playerId, trimmedName || null, score),
      );
    }
    if (method === "DELETE") {
      return respond(await room.deleteResult(gameId, playerId));
    }
  }

  return error(404, "not_found");
}

export default {
  fetch: (request, env) => handleApi(request, env),
} satisfies ExportedHandler<Env>;
