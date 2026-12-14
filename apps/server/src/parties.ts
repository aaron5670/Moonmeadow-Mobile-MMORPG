import { randomUUID } from "node:crypto";
import type { Client } from "@colyseus/core";
import type { PartyDestination, PartyReply, WorldState } from "@rpg/protocol";
import { PARTY, PARTY_LIMIT, partyIntent, signalNearby } from "@rpg/protocol";

import type { FriendStore } from "./friend-storage.ts";
import type { Departure } from "./housing.ts";

export type Route = (destination: PartyDestination) => Departure | undefined;
export interface Vote {
  abort?: () => void;
  confirmed: Set<Member>;
  current: () => boolean;
  destination: PartyDestination;
  end: (message?: string) => void;
  token: string;
}
interface Member {
  client: Client;
  group?: Set<Member> | undefined;
  id: string;
  incoming?: Offer | undefined;
  name: string;
  outgoing: Set<Member>;
  ready: boolean;
  requests: number[];
  route: Route;
  vote?: Vote | undefined;
  world: WorldState;
}
interface Offer {
  leader: Member;
  remote: boolean;
  timer: NodeJS.Timeout;
  token: string;
  until: number;
}
function online(actor: Member) {
  return actor.world.players.has(actor.client.sessionId);
}
function leader(actor: Member) {
  return actor.group?.values().next().value ?? actor;
}
function send(actor: Member, message = "") {
  if (!online(actor)) {
    return;
  }
  const offer = actor.incoming;
  const { vote } = actor;
  actor.client.send(PARTY, {
    trip: vote && {
      token: vote.token,
      destination: vote.destination,
      confirmed: vote.confirmed.has(actor),
      count: vote.confirmed.size,
    },
    members: Array.from(actor.group ?? [], (member) => ({
      name: member.name,
      self: member === actor,
      ready: member.ready,
    })),
    offer: offer && { name: offer.leader.name, token: offer.token },
    message,
  } satisfies PartyReply);
}
function publish(actor: Member) {
  for (const member of actor.group ?? []) {
    send(member);
  }
}
function cancel(actor: Member) {
  const invite = actor.incoming;
  if (invite) {
    clearTimeout(invite.timer);
    invite.leader.outgoing.delete(actor);
    actor.incoming = undefined;
  }
}
function withdraw(actor: Member) {
  for (const target of actor.outgoing) {
    cancel(target);
    send(target, "Invitation ended.");
  }
}
function remove(actor: Member, disband = false) {
  withdraw(actor);
  const { group } = actor;
  if (!group) {
    return;
  }
  actor.vote?.end("Party changed. Trip cancelled.");
  group.delete(actor);
  actor.group = undefined;
  actor.ready = false;
  send(actor, "You left the party.");
  for (const member of group) {
    if (disband || group.size < 2) {
      withdraw(member);
      member.group = undefined;
      member.ready = false;
      send(member, "Party ended.");
    } else {
      send(member);
    }
  }
}

const unavailable = "Invitation unavailable.";
export class Parties {
  private readonly friends: () => FriendStore;
  private readonly travel: (vote: Vote, sources: Departure[]) => Promise<void>;
  private readonly members = new Map<string, Member>();
  private readonly denied: (a: string, b: string) => boolean;
  private readonly identity: (session: string) => string | undefined;
  constructor(
    denied: (a: string, b: string) => boolean,
    identity: (session: string) => string | undefined,
    travel: (vote: Vote, sources: Departure[]) => Promise<void>,
    friends: () => FriendStore
  ) {
    this.travel = travel;
    this.friends = friends;
    this.identity = identity;
    this.denied = denied;
  }

  // Room handoffs bind the destination before retiring the source. A device
  // takeover retires the previous session first, ending its membership.
  bind(
    id: string,
    client: Client,
    world: WorldState,
    name: string,
    route: Route
  ) {
    const current = this.members.get(id);
    if (current) {
      if (current.world !== world) {
        withdraw(current);
        cancel(current);
      }
      current.vote?.end("Party moved. Trip cancelled.");
      current.route = route;
      current.client = client;
      current.world = world;
      return;
    }
    this.members.set(id, {
      id,
      client,
      world,
      name,
      route,
      outgoing: new Set(),
      requests: [],
      ready: false,
    });
  }
  audience(client: Client, channel: "local" | "party") {
    const id = this.identity(client.sessionId);
    const actor = id && this.members.get(id);
    if (!actor || actor.client !== client || !online(actor)) {
      return;
    }
    const { name, world, group } = actor;
    if (channel === "party") {
      return group && { name, recipients: Array.from(group).filter(online) };
    }
    const self = world.players.get(client.sessionId);
    if (!self) {
      return;
    }
    const recipients: Member[] = [];
    for (const [session, player] of world.players) {
      const key = this.identity(session);
      const peer = key && this.members.get(key);
      if (
        peer &&
        peer.world === world &&
        peer.client.sessionId === session &&
        signalNearby(world.area, self, player)
      ) {
        recipients.push(peer);
      }
    }
    return { name, recipients };
  }
  sync(id: string, client: Client) {
    const actor = this.members.get(id);
    if (actor?.client === client && (actor.group || actor.incoming)) {
      send(actor);
    }
  }
  unbind(id: string, client: Client) {
    const actor = this.members.get(id);
    if (actor?.client === client) {
      this.members.delete(id);
      cancel(actor);
      remove(actor);
    }
  }
  block(a: string, b: string) {
    const actor = this.members.get(a);
    const target = this.members.get(b);
    if (!(actor && target)) {
      return;
    }
    if (actor.group?.has(target)) {
      remove(actor);
    }
    for (const member of [actor, target]) {
      if (member.incoming && !this.allowed(member.incoming.leader, member)) {
        cancel(member);
        send(member, unavailable);
      }
    }
  }
  recheck(id: string) {
    const actor = this.members.get(id);
    if (!actor) {
      return;
    }
    for (const target of [actor, ...actor.outgoing]) {
      const offer = target.incoming;
      if (offer?.remote && !this.allowed(offer.leader, target, true)) {
        cancel(target);
        send(target, unavailable);
      }
    }
  }
  private allowed(
    from: Member,
    to: Member,
    remote = to.incoming?.remote ?? false
  ) {
    if (
      from === to ||
      to.group ||
      leader(from) !== from ||
      (remote
        ? !this.friends().allowed(from.id, to.id)
        : from.world !== to.world) ||
      !online(from) ||
      !online(to) ||
      from.group?.size === PARTY_LIMIT
    ) {
      return false;
    }
    for (const member of from.group ?? [from]) {
      if (this.denied(member.id, to.id)) {
        return false;
      }
    }
    return true;
  }
  private nearby(actor: Member, name: string) {
    const { world } = actor;
    const player = world.players.get(actor.client.sessionId);
    const entry = Array.from(world.players).find(
      ([, candidate]) => candidate.name === name
    );
    const id = entry && this.identity(entry[0]);
    const target = id && this.members.get(id);
    const other = target && world.players.get(target.client.sessionId);
    return target && player && other && signalNearby(world.area, player, other)
      ? target
      : undefined;
  }
  private invite(actor: Member, name: string, remote: boolean) {
    const peer = remote
      ? this.friends()
          .list(actor.id)
          .find((friend) => friend.name === name)
      : undefined;
    const target = remote
      ? peer && this.members.get(peer.id)
      : this.nearby(actor, name);
    if (
      !target ||
      actor.outgoing.size >= PARTY_LIMIT ||
      target.incoming ||
      !this.allowed(actor, target, remote)
    ) {
      send(actor, unavailable);
      return;
    }
    const timer = setTimeout(() => {
      cancel(target);
      send(target, "Invitation expired.");
      send(actor, "Invitation expired.");
    }, 30_000).unref();
    target.incoming = {
      remote,
      leader: actor,
      token: randomUUID(),
      until: performance.now() + 30_000,
      timer,
    };
    actor.outgoing.add(target);
    send(target);
    send(actor, `Invited ${name} for 30 seconds.`);
  }
  private answer(actor: Member, token: string, accept: boolean) {
    const offer = actor.incoming;
    if (offer?.token !== token) {
      send(actor, unavailable);
      return;
    }
    cancel(actor);
    const from = offer.leader;
    if (
      performance.now() >= offer.until ||
      !this.allowed(from, actor, offer.remote)
    ) {
      send(actor, unavailable);
      return;
    }
    if (!accept) {
      send(actor, "Invitation declined.");
      send(from, `${actor.name} declined.`);
      return;
    }
    // Capacity, consent and assignment share one synchronous turn.
    withdraw(actor);
    cancel(from);
    const group = from.group ?? new Set([from]);
    from.vote?.end("Party changed. Trip cancelled.");
    group.add(actor);
    actor.group = group;
    from.group = group;
    for (const target of from.outgoing) {
      if (!this.allowed(from, target)) {
        cancel(target);
        send(target, unavailable);
      }
    }
    publish(actor);
  }
  drop(client: Client) {
    const id = this.identity(client.sessionId);
    const actor = id && this.members.get(id);
    if (actor && actor.client === client) {
      actor.vote?.end("A player disconnected. Trip cancelled.");
    }
  }
  private static propose(actor: Member, destination: PartyDestination) {
    const { group } = actor;
    if (
      !group ||
      actor.vote ||
      leader(actor) !== actor ||
      !Array.from(group).every(online)
    ) {
      send(actor, "Wait for the leader and all party members.");
      return;
    }
    const until = performance.now() + 30_000;
    const timer = setTimeout(() => vote.end("Trip expired."), 30_000).unref();
    const vote: Vote = {
      token: randomUUID(),
      destination,
      confirmed: new Set(),
      current: () =>
        actor.vote === vote &&
        performance.now() < until &&
        Array.from(group).every(online),
      end(message) {
        if (actor.vote !== vote) {
          return;
        }
        clearTimeout(timer);
        for (const member of group) {
          member.vote = undefined;
          if (message) {
            send(member, message);
          }
        }
        if (message) {
          vote.abort?.();
        }
      },
    };
    for (const member of group) {
      member.vote = vote;
    }
    publish(actor);
  }
  private confirm(actor: Member, token: string, agreed: boolean) {
    const { vote, group } = actor;
    if (!group || vote?.token !== token || !vote.current()) {
      send(actor, "Trip unavailable.");
      return;
    }
    if (!agreed) {
      vote.end("Trip cancelled.");
      return;
    }
    if (vote.confirmed.has(actor)) {
      return;
    }
    vote.confirmed.add(actor);
    publish(actor);
    if (vote.confirmed.size !== group.size) {
      return;
    }
    const sources: Departure[] = [];
    for (const member of group) {
      const source = member.route(vote.destination);
      if (!source?.ready()) {
        vote.end(
          vote.destination === "hill"
            ? "Everyone must stand at the open Moonstone Hill gate."
            : "Wait until everyone can travel. Leave the hill at its gate."
        );
        return;
      }
      sources.push(source);
    }
    this.travel(vote, sources).catch(() => vote.end("Trip failed. Try again."));
  }
  receive(id: string | undefined, client: Client, raw: unknown) {
    const actor = id && this.members.get(id);
    if (!actor || actor.client !== client || !online(actor)) {
      return;
    }
    const now = performance.now();
    actor.requests = actor.requests.filter((time) => now - time < 2000);
    if (actor.requests.length >= 10) {
      return;
    }
    actor.requests.push(now);
    const result = partyIntent.safeParse(raw);
    if (!result.success) {
      send(actor, "Invalid party request.");
      return;
    }
    const intent = result.data;
    switch (intent.action) {
      case "propose":
        Parties.propose(actor, intent.destination);
        return;
      case "confirm":
      case "cancel":
        this.confirm(actor, intent.token, intent.action === "confirm");
        return;
      case "invite":
      case "meet":
        this.invite(actor, intent.name, intent.action === "meet");
        return;
      case "accept":
      case "decline":
        this.answer(actor, intent.token, intent.action === "accept");
        return;
      case "ready":
        if (actor.group && actor.ready !== intent.value) {
          if (!intent.value) {
            actor.vote?.end("Trip cancelled.");
          }
          actor.ready = intent.value;
          publish(actor);
        }
        return;
      case "leave":
      case "disband":
        if (
          actor.group &&
          (intent.action === "leave" || leader(actor) === actor)
        ) {
          remove(actor, intent.action === "disband");
        } else {
          send(actor, "Party action unavailable.");
        }
        return;
      default:
        return;
    }
  }
}
