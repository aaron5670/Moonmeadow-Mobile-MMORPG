import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "@colyseus/sdk";
import type { SafetyReply, WorldState } from "@rpg/protocol";
import {
  READY,
  ROOM,
  SAFETY,
  SIGNAL,
  SIGNAL_MS,
  safetyReply,
  World,
} from "@rpg/protocol";
import { defaults } from "../src/character.ts";
import { Moderation } from "../src/moderation.ts";
import { previewAccounts } from "../src/preview.ts";
import { createGameServer } from "../src/server.ts";

const restored = /restrict.*appeal.*restore/u;
const upheld = /uphold.*expire/u;

test("only the recipient can report and only the reviewer can restrict or restore", () => {
  let now = 100;
  const desk = new Moderation(() => now);
  const ref = desk.observe("sender", "reader", "Willow", "signal", "help");
  assert.ok(ref);
  const intent = { action: "report", ref, reason: "Spam" };
  assert.equal(
    desk.request("stranger", intent).message,
    "Interaction unavailable."
  );
  assert.equal(
    desk.request("reader", { ...intent, ref: randomUUID() }).message,
    "Interaction unavailable."
  );
  assert.equal(
    desk.request("reader", { ...intent, target: "someone" }).message,
    "Interaction unavailable."
  );
  const reply = desk.request("reader", intent);
  assert.equal(reply.message, "Report received.");
  const [receipt] = reply.receipts;
  assert.ok(receipt);
  assert.equal(desk.request("reader", intent).receipts.length, 1);
  assert.equal(desk.request("stranger", { action: "list" }).receipts.length, 0);
  assert.equal(
    desk.request("reader", { action: "restrict", id: receipt.id }).message,
    "Interaction unavailable."
  );
  assert.equal(desk.allows("sender", "reader"), true);
  assert.equal(desk.review(`restrict ${receipt.id}`), "Updated.");
  assert.equal(desk.allows("sender", "reader"), false);
  const appeal = { action: "appeal", id: receipt.id };
  assert.equal(
    desk.request("reader", appeal).message,
    "Interaction unavailable."
  );
  assert.equal(desk.request("sender", appeal).message, "Appeal received.");
  assert.equal(desk.review(`restore ${receipt.id}`), "Updated.");
  assert.equal(desk.allows("sender", "reader"), true);
  assert.match(desk.review("queue"), restored);
  now += 86_400_001;
  assert.equal(desk.review("queue"), "[]");
  assert.equal(desk.request("reader", { action: "list" }).receipts.length, 0);
});

test("references expire independently of mutes, decisions and appeals", () => {
  let now = 100;
  const desk = new Moderation(() => now);
  const ref = desk.observe("sender", "reader", "Willow", "signal", "thanks");
  const other = desk.observe("sender", "reader", "Willow", "signal", "coming");
  assert.equal(
    desk.request("reader", { action: "mute", ref }).message,
    "Player muted for you."
  );
  assert.equal(desk.allows("sender", "reader"), false);
  assert.equal(desk.allows("sender", "other"), true);
  assert.equal(
    desk.observe("sender", "reader", "Willow", "signal", "help"),
    undefined
  );
  assert.equal(
    desk.request("reader", { action: "unmute", ref }).message,
    "Player unmuted."
  );
  const [entry] = desk.request("reader", {
    action: "report",
    ref,
    reason: "Spam",
  }).receipts;
  assert.ok(entry);
  assert.equal(desk.review(`restrict ${entry.id}`), "Updated.");
  assert.equal(
    desk.request("sender", { action: "appeal", id: entry.id }).message,
    "Appeal received."
  );
  assert.equal(desk.review(`uphold ${entry.id}`), "Updated.");
  now += 300_001;
  assert.equal(
    desk.request("reader", { action: "report", ref: other, reason: "Spam" })
      .message,
    "Interaction unavailable."
  );
  assert.equal(desk.allows("sender", "reader"), false);
  now += 600_000;
  assert.equal(desk.allows("sender", "reader"), true);
  assert.equal(
    desk.request("sender", { action: "list" }).decisions[0]?.status,
    "Expired"
  );
  assert.match(desk.review("queue"), upheld);
});

test("moderator restrictions follow an account through reconnect without exposing reports", async (t) => {
  const desk = new Moderation();
  const server = createGameServer(undefined, previewAccounts("test"), {
    moderation: desk,
  });
  await server.listen(0, "127.0.0.1");
  t.after(() => server.gracefullyShutdown(false));
  const address = server.transport.server?.address();
  assert.ok(address && typeof address === "object");
  const origin = `http://127.0.0.1:${address.port}`;
  async function setup(name: string) {
    const response = await fetch(`${origin}/guest`, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "guest", look: { ...defaults(0), name } }),
    });
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    return new Client(origin, { headers: { origin, cookie } });
  }
  async function join(client: Client) {
    const room = await client.joinOrCreate<WorldState>(ROOM, {}, World);
    room.reconnection.enabled = false;
    const signals: unknown[] = [];
    const replies: SafetyReply[] = [];
    room.onMessage<unknown>(SAFETY, (raw) =>
      replies.push(safetyReply.parse(raw))
    );
    room.onMessage<unknown>(SIGNAL, (raw) => signals.push(raw));
    room.onMessage("*", () => undefined);
    room.send(READY, true);
    await t.waitFor(() => assert.ok(room.state.players.has(room.sessionId)));
    return {
      room,
      signals,
      async act(raw: unknown = { action: "list" }) {
        room.send(SAFETY, raw);
        return await t.waitFor(() => {
          const reply = replies.shift();
          assert.ok(reply);
          return reply;
        });
      },
    };
  }
  const sender = await setup("Briar");
  const a = await join(sender);
  const b = await join(await setup("Willow"));
  const c = await join(await setup("Hazel"));
  a.room.send(SIGNAL, "help");
  await t.waitFor(() => assert.equal(b.signals.length, 1));
  const [seen] = (await b.act()).recent;
  assert.equal(seen?.name, "Briar");
  const report = { action: "report", ref: seen.ref, reason: "Spam" };
  assert.equal((await c.act(report)).message, "Interaction unavailable.");
  const [receipt] = (await b.act(report)).receipts;
  assert.ok(receipt);
  assert.equal((await c.act()).receipts.length, 0);
  assert.equal(
    (await b.act({ action: "restrict", id: receipt.id })).message,
    "Interaction unavailable."
  );
  assert.equal((await a.act()).decisions.length, 0);
  assert.equal(desk.review(`restrict ${receipt.id}`), "Updated.");
  await a.room.leave();
  const back = await join(sender);
  assert.equal((await back.act()).decisions[0]?.status, "Restricted");
  await delay(SIGNAL_MS + 50);
  back.room.send(SIGNAL, "thanks");
  await delay(200);
  assert.equal(b.signals.length, 1);
  assert.equal(c.signals.length, 1);
  assert.equal(
    (await back.act({ action: "appeal", id: receipt.id })).message,
    "Appeal received."
  );
  assert.equal(desk.review(`restore ${receipt.id}`), "Updated.");
  assert.equal((await back.act()).decisions[0]?.status, "Restored");
  assert.equal((await b.act()).receipts[0]?.closed, true);
  assert.equal(JSON.stringify(c.room.state).includes(receipt.id), false);
  assert.equal(
    (await b.act({ action: "mute", ref: seen.ref })).message,
    "Player muted for you."
  );
  await delay(SIGNAL_MS + 50);
  back.room.send(SIGNAL, "coming");
  await t.waitFor(() => assert.equal(c.signals.length, 2));
  assert.equal(b.signals.length, 1);
  await Promise.all([back.room.leave(), b.room.leave(), c.room.leave()]);
});

test("the desk bounds reports and a dismissal creates no restriction", () => {
  const desk = new Moderation();
  const refs = Array.from({ length: 4 }, () =>
    desk.observe("sender", "reader", "Willow", "signal", "thanks")
  );
  const replies = refs.map((ref) =>
    desk.request("reader", { action: "report", reason: "Spam", ref })
  );
  const [entry] = replies[0]?.receipts ?? [];
  assert.ok(entry);
  assert.equal(
    replies.at(-1)?.message,
    "Report limit reached. Try again later."
  );
  assert.equal(desk.review(`dismiss ${entry.id}`), "Updated.");
  assert.equal(desk.review(`restrict ${entry.id}`), "Interaction unavailable.");
  assert.equal(desk.allows("sender", "reader"), true);
});
