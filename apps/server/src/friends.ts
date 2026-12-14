import { randomUUID } from "node:crypto";
import type { Client } from "@colyseus/core";
import type { FriendReply, WorldState } from "@rpg/protocol";
import { FRIENDS, friendIntent, signalNearby } from "@rpg/protocol";
import type { Account, Housing } from "./housing.ts";

interface Person {
  id: string;
  name: string;
}
interface Request {
  from: Person;
  timer: NodeJS.Timeout;
  to: Person;
  token: string;
  until: number;
}
const unavailable = "Friend request unavailable.";

export class Friends {
  private readonly housing: Housing;
  private readonly live = new Map<string, Client>();
  private readonly requests = new Map<string, Set<Request>>();
  private readonly rate = new WeakMap<Client, number[]>();
  private readonly latest = new WeakMap<Client, string>();
  constructor(housing: Housing) {
    this.housing = housing;
  }
  bind(id: string, client: Client) {
    this.live.set(id, client);
    this.notify(id, true);
    if (this.requests.has(id)) {
      this.send(id);
    }
  }
  unbind(id: string, client: Client) {
    if (this.live.get(id) === client) {
      this.live.delete(id);
      this.notify(id, true);
    }
  }
  private notify(id: string, onlyVisible = false) {
    for (const peer of this.housing.store.friends.list(id)) {
      if (
        this.housing.store.friends.visible(peer.id) &&
        (!onlyVisible || this.housing.store.friends.allowed(id, peer.id))
      ) {
        this.send(peer.id);
      }
    }
  }
  private pending(id: string) {
    return Array.from(this.requests.get(id) ?? []);
  }
  private send(id: string, message = "") {
    const client = this.live.get(id);
    if (!client) {
      return;
    }
    const store = this.housing.store.friends;
    const pending = this.pending(id);
    const reply: FriendReply = {
      friends: store.list(id).map((peer) => ({
        name: peer.name,
        online: store.allowed(id, peer.id) && this.live.has(peer.id),
      })),
      visible: store.visible(id),
      incoming: pending
        .filter((item) => item.to.id === id)
        .map(({ from, token }) => ({ name: from.name, token })),
      outgoing: pending
        .filter((item) => item.from.id === id)
        .map((item) => item.to.name),
      message,
    };
    const key = JSON.stringify({ ...reply, message: "" });
    if (key !== this.latest.get(client) || message) {
      client.send(FRIENDS, reply);
      this.latest.set(client, key);
    }
  }
  private clear(request: Request) {
    clearTimeout(request.timer);
    for (const { id } of [request.from, request.to]) {
      const entries = this.requests.get(id);
      entries?.delete(request);
      if (!entries?.size) {
        this.requests.delete(id);
      }
    }
  }
  block(a: string, b: string) {
    const pending = this.pending(a).find(
      (req) => req.from.id === b || req.to.id === b
    );
    if (pending) {
      this.clear(pending);
    }
    for (const id of [a, b]) {
      const client = this.live.get(id);
      if (client && (pending || this.latest.has(client))) {
        this.send(id);
      }
    }
  }
  private offer(from: Person, to: Person) {
    const request: Request = {
      from,
      to,
      token: randomUUID(),
      until: performance.now() + 60_000,
      timer: setTimeout(() => {
        this.clear(request);
        this.send(from.id, "Friend request expired.");
        this.send(to.id, "Friend request expired.");
      }, 60_000).unref(),
    };
    for (const { id } of [from, to]) {
      const entries = this.requests.get(id) ?? new Set<Request>();
      entries.add(request);
      this.requests.set(id, entries);
    }
    this.send(from.id, "Friend request sent for one minute.");
    this.send(to.id);
  }
  private async answer(account: Account, request: Request, accept: boolean) {
    const peer = request.from;
    this.clear(request);
    if (!accept || performance.now() >= request.until) {
      this.send(account.id, accept ? unavailable : "Friend request declined.");
      this.send(peer.id);
      return;
    }
    try {
      const saved = await this.housing.store.friends.change(
        { ...account, name: account.look.name },
        peer,
        true
      );
      if (saved && !this.housing.store.blocks.denied(peer.id, account.id)) {
        this.send(account.id, "Friend added.");
        this.send(peer.id, "Friend added.");
        return;
      }
    } catch {
      // A failed save must not publish consent.
    }
    this.send(account.id, unavailable);
    this.send(peer.id);
  }
  private async request(
    world: WorldState,
    client: Client,
    account: Account,
    name: string
  ) {
    const self = world.players.get(client.sessionId);
    const entry = Array.from(world.players).find(
      ([, candidate]) => candidate.name === name
    );
    const id = entry && this.housing.identity(entry[0]);
    const { blocks, friends } = this.housing.store;
    const own = this.pending(account.id);
    if (
      !(
        entry &&
        self &&
        id &&
        id !== account.id &&
        signalNearby(world.area, self, entry[1]) &&
        this.live.get(id)?.sessionId === entry[0]
      ) ||
      blocks.denied(account.id, id) ||
      friends.list(account.id).some((peer) => peer.id === id)
    ) {
      this.send(account.id, unavailable);
      return;
    }
    const other = own.find((item) => item.from.id === id);
    if (other) {
      await this.answer(account, other, true);
      return;
    }
    const sent = own.filter((item) => item.from.id === account.id);
    if (
      sent.length >= 4 ||
      sent.some((item) => item.to.id === id) ||
      this.pending(id).filter((item) => item.to.id === id).length >= 4
    ) {
      this.send(account.id, unavailable);
      return;
    }
    this.offer({ id: account.id, name: account.look.name }, { id, name });
  }
  async receive(
    world: WorldState,
    client: Client,
    account: Account | undefined,
    raw: unknown
  ) {
    if (
      !account ||
      this.live.get(account.id) !== client ||
      !world.players.has(client.sessionId)
    ) {
      return;
    }
    const { id } = account;
    const now = performance.now();
    const times = (this.rate.get(client) ?? []).filter(
      (time) => now - time < 2000
    );
    if (times.length >= 10) {
      return;
    }
    this.rate.set(client, [...times, now]);
    const parsed = friendIntent.safeParse(raw);
    if (!parsed.success) {
      this.send(id, unavailable);
      return;
    }
    const intent = parsed.data;
    const { friends } = this.housing.store;
    try {
      switch (intent.action) {
        case "list":
          this.latest.delete(client);
          this.send(id);
          return;
        case "request":
          await this.request(world, client, account, intent.name);
          return;
        case "accept":
        case "decline": {
          const request = this.pending(id).find(
            (item) => item.to.id === id && item.token === intent.token
          );
          if (request) {
            await this.answer(account, request, intent.action === "accept");
            return;
          }
          break;
        }
        case "visibility":
          if (await friends.visibility(account, intent.visible)) {
            this.housing.parties.recheck(id);
            this.send(
              id,
              intent.visible
                ? "Online status shared with friends."
                : "Online status hidden."
            );
            this.notify(id);
            return;
          }
          break;
        case "remove": {
          const peer = friends
            .list(id)
            .find((person) => person.name === intent.name);
          if (
            peer &&
            (await friends.change(
              { ...account, name: account.look.name },
              peer,
              false
            ))
          ) {
            this.housing.parties.recheck(id);
            this.send(id, "Friend removed.");
            this.send(peer.id);
            return;
          }
          break;
        }
        default:
          break;
      }
    } catch {
      this.send(id, "Could not save your change. Try again.");
      return;
    }
    this.send(id, unavailable);
  }
}
