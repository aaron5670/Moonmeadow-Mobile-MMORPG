import type { Client } from "@colyseus/core";
import { ClientState, matchMaker, ServerError } from "@colyseus/core";
import type { HomeIntent, HomeReply } from "@rpg/protocol";
import {
  blankJournal,
  HOME_REPLY,
  HOME_ROOM,
  ROOM,
  starter,
  TRANSFER,
} from "@rpg/protocol";
import type { HomeRecord, HomeStore } from "./home-storage.ts";
import { memoryHomes } from "./home-storage.ts";
import type { Moonfall } from "./moonfall.ts";
import type { Runtime } from "./runtime.ts";
import { ownership } from "./saves.ts";
import type { Store } from "./storage.ts";

export type Account = Awaited<ReturnType<Store["claim"]>>;
export interface Journey {
  account: Account;
  fedUntil: number;
  healAt: number;
  hp: number;
  meal: string;
  moon: Moonfall;
  potionAt: number;
  routeAt: number;
}
type Retire = () => Promise<void>;
export interface Departure {
  account: Account;
  client: Client;
  finish: () => void;
  prepare: () => Promise<Journey | undefined>;
  ready: () => boolean;
  retire: Retire;
}
interface Ticket {
  expiry: number;
  release: () => void;
  revision: number;
  roomId: string;
  source: Departure;
}
export function reply(client: Client, message: HomeReply) {
  client.send(HOME_REPLY, message);
}
export const unavailable = "This home is unavailable.";
export function reject(client: Client, message = unavailable) {
  reply(client, { action: "error", message });
}
function deny(): never {
  throw new ServerError(403, unavailable);
}
type Destination = Extract<
  HomeIntent,
  { action: "visit" | "enter" | "create" }
>;
type Discovery = Extract<HomeIntent, { action: "list" | "favorite" }>;
interface Neighborhood {
  roomId: string;
  visitors: Set<string>;
}

export class Housing {
  readonly sessions = ownership();
  readonly store: HomeStore;
  private readonly active = new Map<string, Neighborhood>();
  private readonly queue = new Map<string, Promise<void>>();
  private readonly passes = new Map<string, Ticket>();
  private readonly pending = new Set<Retire>();
  private readonly watchers = new Map<
    Client,
    { walk: Set<string>; page: Set<string> }
  >();
  private readonly connections = new Map<string, string>();
  private readonly preview = new Map<string, Account>();
  private readonly recovery = new Map<string, Journey>();
  private generation = 0;
  private starting = 0;
  private readonly game: Runtime | undefined;
  readonly auth: Runtime["auth"] | undefined;
  constructor(game?: Runtime, preview?: Runtime["auth"]) {
    this.game = game;
    this.store = game?.store.homes ?? memoryHomes();
    this.auth = game?.auth ?? preview;
  }
  async authenticate(headers: Headers) {
    const user = await this.auth?.current(headers);
    if (!user) {
      return false;
    }
    if (!(this.game || this.preview.has(user.id))) {
      this.preview.set(user.id, {
        id: user.id,
        writer: user.id,
        xp: 0,
        inventory: {},
        look: user.look,
        profile: starter,
        journal: blankJournal(),
        position: undefined,
      });
    }
    return user.id;
  }
  bind(client: Client, account: Account) {
    this.connections.set(client.sessionId, account.id);
  }
  unbind(client: Client) {
    this.connections.delete(client.sessionId);
    this.forget(client);
  }
  async allows(request: Request, headers: Headers) {
    if (!this.auth) {
      return true;
    }
    if (!this.auth.trusted(headers)) {
      return false;
    }
    const params = new URL(request.url).searchParams;
    if (!params.has("reconnectionToken")) {
      return true;
    }
    const id = this.connections.get(params.get("sessionId") ?? "");
    return Boolean(id && id === (await this.auth.authenticate(headers)));
  }
  async claim(id: string) {
    if (this.game) {
      return await this.game.store.claim(id);
    }
    return this.preview.get(id) ?? deny();
  }
  remember(account: Account) {
    if (!this.game) {
      this.preview.set(account.id, account);
    }
  }
  recover(journey: Journey) {
    const { id } = journey.account;
    this.recovery.set(id, journey);
    setTimeout(() => {
      if (this.recovery.get(id) === journey) {
        this.recovery.delete(id);
      }
    }, 30_000).unref();
  }
  resume(id: string) {
    const journey = this.recovery.get(id);
    this.recovery.delete(id);
    return journey;
  }
  async valid(account: Account) {
    return this.game
      ? await this.game.store.valid(account.id, account.writer)
      : this.preview.has(account.id);
  }
  async info(account: Account, client: Client) {
    const own = await this.store.own(account.id);
    reply(client, {
      action: "info",
      info: {
        owner: false,
        visibility: own?.visibility ?? null,
        motif: own?.motif ?? "pumpkin",
      },
    });
  }
  async discover(client: Client, account: Account, query: Discovery) {
    const { generation } = this;
    if (query.action === "favorite") {
      if (await this.store.favorite(account, query.id, query.pin)) {
        reply(client, query);
      } else {
        reject(client, "Favorite unavailable. Pin up to six homes.");
      }
      return;
    }
    const seen = this.watchers.get(client) ?? {
      walk: new Set<string>(),
      page: new Set<string>(),
    };
    this.watchers.set(client, seen);
    const homes = await this.store.list(account.id, query);
    if (this.watchers.get(client) !== seen) {
      return;
    }
    if (generation !== this.generation) {
      reject(client, "Homes changed. Please try again.");
      return;
    }
    seen[query.mode === "walk" ? "walk" : "page"] = new Set(
      homes.map((home) => home.id)
    );
    reply(client, { action: "list", query, homes });
  }
  forget(client: Client) {
    this.watchers.delete(client);
  }
  hide(id: string) {
    this.generation += 1;
    for (const [client, seen] of this.watchers) {
      const visible = seen.walk.delete(id);
      if (seen.page.delete(id) || visible) {
        reply(client, { action: "hidden", id });
      }
    }
  }
  dispose(id: string, roomId: string) {
    if (this.active.get(id)?.roomId === roomId) {
      this.active.delete(id);
    }
  }
  left(id: string, session: string) {
    this.active.get(id)?.visitors.delete(session);
  }
  // The queue covers cold creation, seat counting and access changes for one address.
  async serial(id: string, work: () => Promise<void>) {
    const task = (this.queue.get(id) ?? Promise.resolve()).then(work);
    const tail = task.catch(() => undefined);
    this.queue.set(id, tail);
    try {
      await task;
    } finally {
      if (this.queue.get(id) === tail) {
        this.queue.delete(id);
      }
    }
  }
  private async wake(id: string) {
    const current = this.active.get(id);
    if (current) {
      return current;
    }
    if (this.starting >= 16) {
      return;
    }
    this.starting += 1;
    try {
      const room = await matchMaker.createRoom(HOME_ROOM, { id });
      const entry = { roomId: room.roomId, visitors: new Set<string>() };
      this.active.set(id, entry);
      return entry;
    } finally {
      this.starting -= 1;
    }
  }
  private offer(
    source: Departure,
    seat: Awaited<ReturnType<typeof matchMaker.joinOrCreate>>,
    revision: number,
    release: () => void
  ) {
    const { sessionId, roomId } = seat;
    const ticket = {
      source,
      roomId,
      revision,
      expiry: Date.now() + 10_000,
      release,
    };
    this.passes.set(sessionId, ticket);
    setTimeout(() => {
      if (this.passes.get(sessionId) === ticket) {
        this.cancel(sessionId, ticket);
      }
    }, 10_000).unref();
    source.client.send(TRANSFER, seat);
  }
  private cancel(session: string, ticket: Ticket) {
    this.passes.delete(session);
    this.pending.delete(ticket.source.retire);
    ticket.release();
  }
  private async reserve(source: Departure, home: HomeRecord) {
    const guest = home.owner !== source.account.id;
    if (guest && home.visibility !== "public") {
      return unavailable;
    }
    const group = await this.wake(home.id);
    if (!group) {
      return "Travel is busy. Please try again.";
    }
    if (guest && group.visitors.size >= 7) {
      return "This home is full. Try again later.";
    }
    const listing = await matchMaker.getRoomById(group.roomId);
    if (!(listing && source.ready())) {
      return unavailable;
    }
    const seat = await matchMaker.reserveSeatFor(listing, {});
    if (guest) {
      group.visitors.add(seat.sessionId);
    }
    this.offer(source, seat, home.accessRevision, () =>
      group.visitors.delete(seat.sessionId)
    );
    return "";
  }
  private destination(account: Account, request: Destination) {
    if (request.action === "visit") {
      return this.store.get(request.id);
    }
    if (request.action === "create") {
      return this.store.create(account, account.look.name, request.visibility);
    }
    return this.store.own(account.id);
  }
  async request(
    source: Departure,
    request: Destination | { action: "return" }
  ) {
    if (this.pending.has(source.retire) || !source.ready()) {
      reject(source.client, "Wait a moment before travelling.");
      return;
    }
    this.pending.add(source.retire);
    try {
      if (request.action === "return") {
        const seat = await matchMaker.joinOrCreate(ROOM, { transfer: true });
        this.offer(source, seat, 0, () => undefined);
        return;
      }
      const { account } = source;
      const home = await this.destination(account, request);
      if (!home) {
        this.pending.delete(source.retire);
        reject(source.client);
        return;
      }
      await this.serial(home.id, async () => {
        const fresh = await this.store.get(home.id);
        const error = fresh ? await this.reserve(source, fresh) : unavailable;
        if (error) {
          this.pending.delete(source.retire);
          reject(source.client, error);
        }
      });
    } catch {
      this.pending.delete(source.retire);
      reject(source.client, "Travel failed. Please try again.");
    }
  }
  async accept(
    client: Client,
    id: string,
    roomId: string,
    home: HomeRecord | undefined,
    enter: (trip: Journey) => Retire
  ) {
    const ticket = this.passes.get(client.sessionId);
    if (
      !ticket ||
      ticket.roomId !== roomId ||
      ticket.source.account.id !== id
    ) {
      deny();
    }
    const { source } = ticket;
    try {
      await this.sessions.move(id, source.retire, async () => {
        if (!(source.ready() && (await this.valid(source.account)))) {
          deny();
        }
        if (
          home &&
          (ticket.revision !== home.accessRevision ||
            (home.owner !== id && home.visibility !== "public"))
        ) {
          deny();
        }
        const trip = await source.prepare();
        if (
          !(trip && source.ready()) ||
          this.passes.get(client.sessionId) !== ticket ||
          Date.now() >= ticket.expiry
        ) {
          deny();
        }
        if (
          client.state !== ClientState.JOINING ||
          source.client.state !== ClientState.JOINED
        ) {
          deny();
        }
        const retire = enter(trip);
        this.recover(trip);
        this.passes.delete(client.sessionId);
        this.pending.delete(source.retire);
        source.finish();
        return retire;
      });
    } catch {
      this.cancel(client.sessionId, ticket);
      deny();
    }
  }
}
