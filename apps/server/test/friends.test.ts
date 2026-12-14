import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import { after, before, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import type { SeatReservation } from "@colyseus/sdk";
import { Client } from "@colyseus/sdk";
import type {
  FriendReply,
  HomeReply,
  PartyReply,
  PeopleReply,
  WorldState,
} from "@rpg/protocol";
import {
  FRIENDS,
  friendReply,
  HOME,
  HOME_REPLY,
  homeReply,
  PARTY,
  PEOPLE,
  partyReply,
  peopleReply,
  READY,
  ROOM,
  TRANSFER,
  WALK_X,
  World,
} from "@rpg/protocol";
import { defaults } from "../src/character.ts";
import { previewAccounts } from "../src/preview.ts";
import { createGameServer } from "../src/server.ts";

const server = createGameServer(undefined, previewAccounts("test"));
let origin: string;
before(async () => {
  await server.listen(0, "127.0.0.1");
  const address = server.transport.server?.address();
  assert.ok(address && typeof address === "object");
  origin = `http://127.0.0.1:${address.port}`;
});
after(() => server.gracefullyShutdown(false));

async function account(name: string, password?: string) {
  const key = password ?? randomUUID();
  const action = password
    ? { action: "login", name, password: key }
    : { action: "register", look: { ...defaults(0), name }, password: key };
  const response = await fetch(`${origin}/guest`, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });
  assert.equal(response.status, password ? 200 : 201);
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  return {
    client: new Client(origin, { headers: { origin, cookie } }),
    async signOut() {
      const logout = await fetch(`${origin}/guest`, {
        method: "POST",
        headers: { origin, cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      assert.equal(logout.status, 200);
      return key;
    },
  };
}

async function play(t: TestContext, client: Client, pass?: SeatReservation) {
  const room = await (pass
    ? client.consumeSeatReservation<WorldState>(pass, World)
    : client.joinOrCreate<WorldState>(ROOM, {}, World));
  room.reconnection.enabled = false;
  t.after(async () => {
    await room.leave();
  });
  const friends: FriendReply[] = [];
  const parties: PartyReply[] = [];
  const people: PeopleReply[] = [];
  const homes: HomeReply[] = [];
  const passes: SeatReservation[] = [];
  room.onMessage<unknown>(FRIENDS, (raw) =>
    friends.push(friendReply.parse(raw))
  );
  room.onMessage<unknown>(PARTY, (raw) => parties.push(partyReply.parse(raw)));
  room.onMessage<unknown>(PEOPLE, (raw) => people.push(peopleReply.parse(raw)));
  room.onMessage<unknown>(HOME_REPLY, (raw) =>
    homes.push(homeReply.parse(raw))
  );
  room.onMessage<SeatReservation>(TRANSFER, (seat) => passes.push(seat));
  room.onMessage("*", () => undefined);
  room.send(READY, true);
  const next = <T>(events: T[]) => {
    const trace = new Error("Missing SDK reply").stack;
    return t.waitFor(
      () => {
        const event = events.shift();
        assert.ok(event, trace);
        return event;
      },
      { interval: 5, timeout: 3000 }
    );
  };
  assert.equal((await next(homes)).action, "info");
  const self = () => room.state.players.get(room.sessionId);
  await t.waitFor(() => assert.ok(self()));
  return {
    room,
    client,
    self,
    friends,
    parties,
    friend(intent?: unknown) {
      if (intent) {
        room.send(FRIENDS, intent);
      }
      return next(friends);
    },
    party(intent?: unknown) {
      if (intent) {
        room.send(PARTY, intent);
      }
      return next(parties);
    },
    panel(intent: unknown) {
      room.send(PEOPLE, intent);
      return next(people);
    },
    home(intent: unknown) {
      room.send(HOME, intent);
      return next(homes);
    },
    seat() {
      return next(passes);
    },
  };
}

test("crossed requests, logout, a new device, a private homestead and consent to regroup", async (t) => {
  const first = await account("Wren");
  const a = await play(t, first.client);
  const b = await play(t, (await account("Alder")).client);
  const stranger = await play(t, (await account("Robin")).client);
  assert.equal(
    (await a.friend({ action: "list", id: randomUUID() })).message,
    "Friend request unavailable."
  );
  a.room.send(FRIENDS, { action: "request", name: "Alder" });
  b.room.send(FRIENDS, { action: "request", name: "Wren" });
  await t.waitFor(() => {
    assert.deepEqual(a.friends.at(-1)?.friends, [
      { name: "Alder", online: true },
    ]);
    assert.deepEqual(b.friends.at(-1)?.friends, [
      { name: "Wren", online: true },
    ]);
  });
  assert.deepEqual(stranger.friends, []);
  assert.equal("friends" in stranger.room.state, false);
  b.friends.length = 0;
  await a.room.leave();
  assert.deepEqual((await b.friend()).friends, [
    { name: "Wren", online: false },
  ]);
  const returned = await account("Wren", await first.signOut());
  const back = await play(t, returned.client);
  assert.deepEqual((await b.friend()).friends, [
    { name: "Wren", online: true },
  ]);
  assert.deepEqual((await back.friend({ action: "list" })).friends, [
    { name: "Alder", online: true },
  ]);
  back.room.send(HOME, { action: "create", visibility: "private" });
  const host = await play(t, returned.client, await back.seat());
  assert.notEqual(host.room.roomId, b.room.roomId);
  const result = await stranger.home({
    action: "list",
    mode: "browse",
    name: "Wren",
  });
  assert.ok(result.action === "list" && result.homes.length === 0);
  const meet = { action: "meet", name: "Wren" };
  assert.equal((await stranger.party(meet)).message, "Invitation unavailable.");
  assert.equal(
    (await stranger.friend({ action: "request", name: "Wren" })).message,
    "Friend request unavailable."
  );
  assert.deepEqual(
    await stranger.friend({ action: "request", name: "Nobody" }),
    {
      friends: [],
      incoming: [],
      outgoing: [],
      visible: true,
      message: "Friend request unavailable.",
    }
  );
  assert.equal((await b.party(meet)).message, "Invited Wren for 30 seconds.");
  const { offer } = await host.party();
  assert.ok(offer);
  assert.equal(
    (await host.friend({ action: "visibility", visible: false })).message,
    "Online status hidden."
  );
  assert.equal((await host.party()).message, "Invitation unavailable.");
  assert.equal(
    (await host.party({ action: "accept", token: offer.token })).members.length,
    0
  );
  assert.equal((await b.party(meet)).message, "Invitation unavailable.");
  await t.waitFor(() =>
    assert.deepEqual(b.friends.at(-1)?.friends, [
      { name: "Wren", online: false },
    ])
  );
  await host.friend({ action: "visibility", visible: true });
  await b.party(meet);
  const { offer: next } = await host.party();
  assert.ok(next);
  assert.equal(
    (await host.party({ action: "accept", token: next.token })).members.length,
    2
  );
  assert.equal((await b.party()).members.length, 2);
  // The homestead arrival has a 350 ms return cooldown.
  await delay(400);
  const proposal = await b.party({ action: "propose", destination: "walk" });
  assert.ok(proposal.trip);
  const confirm = { action: "confirm", token: proposal.trip.token };
  await b.party(confirm);
  host.room.send(PARTY, confirm);
  const [one, two] = await Promise.all([b.seat(), host.seat()]);
  assert.equal(one.roomId, two.roomId);
  const [guest, owner] = await Promise.all([
    play(t, b.client, one),
    play(t, returned.client, two),
  ]);
  assert.equal(guest.self()?.x, WALK_X);
  assert.equal(owner.self()?.x, WALK_X);
  assert.equal(
    (await owner.friend({ action: "remove", name: "Alder" })).message,
    "Friend removed."
  );
  await t.waitFor(() => assert.deepEqual(guest.friends.at(-1)?.friends, []));
  guest.friends.length = 0;
  await owner.room.leave();
  await t.waitFor(() =>
    assert.ok(!guest.room.state.players.has(owner.room.sessionId))
  );
  assert.deepEqual(guest.friends, []);
  assert.deepEqual(stranger.parties, []);
});

test("a block invalidates pending acceptance and unblocking does not restore consent", async (t) => {
  const a = await play(t, (await account("Autumn")).client);
  const b = await play(t, (await account("Berry")).client);
  await a.panel({ action: "list" });
  const request = { action: "request", name: "Berry" };
  await a.friend(request);
  const [decline] = (await b.friend()).incoming;
  assert.ok(decline);
  assert.equal(
    (await b.friend({ action: "decline", token: decline.token })).message,
    "Friend request declined."
  );
  assert.deepEqual((await a.friend()).outgoing, []);
  await a.friend(request);
  const [offer] = (await b.friend()).incoming;
  assert.ok(offer);
  const accept = { action: "accept", token: offer.token };
  b.room.send(FRIENDS, accept);
  assert.equal(
    (await a.panel({ action: "block", name: "Berry" })).message,
    "Berry blocked."
  );
  await t.waitFor(() => {
    assert.deepEqual(b.friends.at(-1)?.friends, []);
    assert.deepEqual(b.friends.at(-1)?.incoming, []);
  });
  a.friends.length = 0;
  assert.equal(
    (await a.friend(request)).message,
    "Friend request unavailable."
  );
  await delay(520);
  await a.panel({ action: "unblock", name: "Berry" });
  b.friends.length = 0;
  assert.deepEqual((await b.friend(accept)).friends, []);
});

test("unanswered friend requests expire even without the Players panel", async (t) => {
  const a = await play(t, (await account("Elder")).client);
  const b = await play(t, (await account("Hazel")).client);
  await a.friend({ action: "request", name: "Hazel" });
  const [offer] = (await b.friend()).incoming;
  assert.ok(offer);
  await t.waitFor(
    () => assert.equal(b.friends.at(-1)?.message, "Friend request expired."),
    { interval: 100, timeout: 65_000 }
  );
  assert.deepEqual((await b.friend()).incoming, []);
  assert.equal(
    (await b.friend({ action: "accept", token: offer.token })).message,
    "Friend request unavailable."
  );
});
