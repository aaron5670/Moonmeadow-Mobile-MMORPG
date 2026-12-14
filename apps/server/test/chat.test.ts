import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { test } from "node:test";
import type { SeatReservation } from "@colyseus/sdk";
import { Client } from "@colyseus/sdk";
import type {
  ChatReply,
  PartyReply,
  PeopleReply,
  SafetyReply,
  WorldState,
} from "@rpg/protocol";
import {
  CHAT,
  chatReply,
  HOME,
  PARTY,
  PEOPLE,
  partyReply,
  peopleReply,
  READY,
  ROOM,
  SAFETY,
  SIGNAL,
  safetyReply,
  TRANSFER,
  World,
} from "@rpg/protocol";
import { defaults } from "../src/character.ts";
import { Moderation } from "../src/moderation.ts";
import { previewAccounts } from "../src/preview.ts";
import { createGameServer } from "../src/server.ts";

async function setup(t: TestContext, chat = true) {
  const moderation = new Moderation();
  const server = createGameServer(undefined, previewAccounts("test"), {
    moderation,
    chat,
  });
  await server.listen(0, "127.0.0.1");
  t.after(() => server.gracefullyShutdown(false));
  const address = server.transport.server?.address();
  assert.ok(address && typeof address === "object");
  const origin = `http://127.0.0.1:${address.port}`;
  async function account(name: string) {
    const response = await fetch(`${origin}/guest`, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "guest", look: { ...defaults(0), name } }),
    });
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    return new Client(origin, { headers: { origin, cookie } });
  }
  async function join(name: string, client?: Client, seat?: SeatReservation) {
    const sdk = client ?? (await account(name));
    const room = await (seat
      ? sdk.consumeSeatReservation<WorldState>(seat, World)
      : sdk.joinOrCreate<WorldState>(ROOM, {}, World));
    room.reconnection.enabled = false;
    const messages: ChatReply[] = [];
    const parties: PartyReply[] = [];
    const safety: SafetyReply[] = [];
    const people: PeopleReply[] = [];
    const signals: unknown[] = [];
    const passes: SeatReservation[] = [];
    room.onMessage<unknown>(CHAT, (raw) => messages.push(chatReply.parse(raw)));
    room.onMessage<unknown>(PARTY, (raw) =>
      parties.push(partyReply.parse(raw))
    );
    room.onMessage<unknown>(SAFETY, (raw) =>
      safety.push(safetyReply.parse(raw))
    );
    room.onMessage<unknown>(PEOPLE, (raw) =>
      people.push(peopleReply.parse(raw))
    );
    room.onMessage<unknown>(SIGNAL, (raw) => signals.push(raw));
    room.onMessage<SeatReservation>(TRANSFER, (pass) => passes.push(pass));
    room.onMessage("*", () => undefined);
    const next = <T>(events: T[]) =>
      t.waitFor(
        () => {
          const event = events.shift();
          assert.ok(event);
          return event;
        },
        { interval: 5, timeout: 3000 }
      );
    room.send(READY, true);
    await t.waitFor(() => assert.ok(room.state.players.has(room.sessionId)));
    if (chat) {
      assert.deepEqual(await next(messages), { kind: "enabled" });
    }
    return {
      room,
      messages,
      signals,
      parties,
      say(raw?: unknown) {
        if (raw) {
          room.send(CHAT, raw);
        }
        return next(messages);
      },
      act(raw: unknown) {
        room.send(SAFETY, raw);
        return next(safety);
      },
      panel(raw: unknown) {
        room.send(PEOPLE, raw);
        return next(people);
      },
      party() {
        return next(parties);
      },
      async travel() {
        room.send(HOME, { action: "create", visibility: "private" });
        return await join(name, sdk, await next(passes));
      },
    };
  }
  return { join, moderation };
}
const party = { channel: "party", text: "Meet at the bridge" };
const local = { channel: "local", text: "<b>Willow</b>" };
test("party chat crosses rooms without a local leak, supports reports and stops on leave", async (t) => {
  const { join, moderation } = await setup(t);
  const a = await join("Briar"),
    b = await join("Willow"),
    c = await join("Oak");
  a.room.send(PARTY, { action: "invite", name: "Willow" });
  const { offer } = await b.party();
  assert.ok(offer);
  b.room.send(PARTY, { action: "accept", token: offer.token });
  await t.waitFor(() => assert.equal(a.parties.at(-1)?.members.length, 2));
  const home = await b.travel();
  assert.notEqual(home.room.roomId, a.room.roomId);
  await home.say(local);
  const sent = await a.say(party);
  assert.equal(sent.kind, "line");
  const line = await home.say();
  assert.ok(line.kind === "line" && line.ref);
  assert.equal(line.text, party.text);
  assert.equal(line.name, "Briar");
  const report = { action: "report", reason: "Spam", ref: line.ref };
  assert.equal((await c.act(report)).message, "Interaction unavailable.");
  const [receipt] = (await home.act(report)).receipts;
  assert.ok(receipt);
  assert.equal(moderation.review(`restrict ${receipt.id}`), "Updated.");
  assert.deepEqual(await a.say(party), {
    kind: "error",
    message: "Chat restricted.",
  });
  assert.equal(moderation.review(`restore ${receipt.id}`), "Updated.");
  assert.equal(
    (await home.act({ action: "mute", ref: line.ref })).message,
    "Player muted for you."
  );
  await a.say(party);
  const answer = await home.say({ ...party, text: "Lantern Walk" });
  assert.ok(answer.kind === "line" && answer.text === "Lantern Walk");
  const delivered = await a.say();
  assert.ok(delivered.kind === "line" && delivered.text === "Lantern Walk");
  home.room.send(PARTY, { action: "leave" });
  await t.waitFor(() => assert.equal(a.parties.at(-1)?.members.length, 0));
  assert.deepEqual(await a.say(party), {
    kind: "error",
    message: "Join a party first.",
  });
  assert.deepEqual(await c.say(party), {
    kind: "error",
    message: "Join a party first.",
  });
  assert.deepEqual(home.messages, []);
  assert.deepEqual(c.messages, []);
  assert.equal(JSON.stringify(c.room.state).includes(party.text), false);
  await Promise.all([a.room.leave(), home.room.leave(), c.room.leave()]);
});
test("local text is bounded, rate limited and filtered both ways on block", async (t) => {
  const { join } = await setup(t);
  const a = await join("Ash"),
    b = await join("Reed"),
    c = await join("Brook");
  await a.say(local);
  const line = await b.say();
  assert.ok(line.kind === "line" && line.ref);
  assert.equal(line.text, local.text);
  assert.notDeepEqual(await c.say(), line);
  await b.panel({ action: "list" });
  assert.equal(
    (await b.panel({ action: "block", name: "Ash" })).message,
    "Ash blocked."
  );
  await b.say(local);
  await c.say();
  await a.say(local);
  await c.say();
  const invalid = await Promise.all(
    [
      { ...local, text: "n".repeat(161) },
      { ...local, text: "\n" },
      { ...local, name: "Reed" },
    ].map((bad) => a.say(bad))
  );
  for (const error of invalid) {
    assert.deepEqual(error, {
      kind: "error",
      message: "Use 1–160 characters on one line.",
    });
  }
  assert.deepEqual(await a.say(local), {
    kind: "error",
    message: "Slow down. Try again shortly.",
  });
  assert.deepEqual(a.messages, []);
  assert.deepEqual(b.messages, []);
  assert.deepEqual(c.messages, []);
  await Promise.all([a.room.leave(), b.room.leave(), c.room.leave()]);
});
test("chat off still allows signals", async (t) => {
  const { join } = await setup(t, false);
  const a = await join("Alder"),
    b = await join("Daisy");
  a.room.send(CHAT, local);
  a.room.send(SIGNAL, "help");
  await t.waitFor(() => assert.equal(b.signals.length, 1));
  assert.deepEqual(a.messages, []);
  assert.deepEqual(b.messages, []);
  await Promise.all([a.room.leave(), b.room.leave()]);
});
