import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "@colyseus/sdk";
import type { JournalUpdate, WorldState } from "@rpg/protocol";
import {
  destination,
  JOURNAL,
  landmarks,
  MOVE,
  QUEST,
  READY,
  ROOM,
  ROUTE,
  World,
} from "@rpg/protocol";
import { createGameServer } from "../src/server.ts";

test("the east stone requires a personal survey and only its visitor learns the map clue", async (t) => {
  const server = createGameServer();
  await server.listen(0, "127.0.0.1");
  t.after(() => server.gracefullyShutdown(false));
  const address = server.transport.server?.address();
  assert.ok(address && typeof address === "object");
  async function visit(port: number) {
    const room = await new Client(
      `http://127.0.0.1:${port}`
    ).joinOrCreate<WorldState>(ROOM, {}, World);
    room.onMessage("*", () => undefined);
    const entries: JournalUpdate[] = [];
    room.onMessage<JournalUpdate>(JOURNAL, (update) => entries.push(update));
    room.send(READY, true);
    await t.waitFor(() => assert.ok(entries.length));
    return { room, entries };
  }
  const { room, entries } = await visit(address.port);
  const witness = await visit(address.port);
  const observed = () => witness.room.state.players.get(room.sessionId);
  const step = async (direction: 1 | -1, target: number) => {
    await t.waitFor(
      () => {
        room.send(MOVE, direction);
        const actor = observed();
        assert.ok(actor && direction * (actor.x - target) >= 0);
      },
      { interval: 40, timeout: 3500 }
    );
    room.send(MOVE, 0);
  };
  const travel = async (to: "mira" | "meadow") => {
    room.send(ROUTE, to);
    await t.waitFor(() => assert.equal(observed()?.x, destination(to)));
  };
  // Travel and quest inputs have 350 ms and 200 ms cooldowns.
  await travel("mira");
  room.send(QUEST, { id: "mira", action: "accept" });
  await t.waitFor(() => assert.equal(entries.at(-1)?.book.mira, "active"));
  await delay(425);
  await travel("meadow");
  await step(-1, landmarks.west);
  await step(1, landmarks.east);
  await t.waitFor(() =>
    assert.ok(entries.at(-1)?.book.east && entries.at(-1)?.book.west)
  );
  await travel("mira");
  room.send(QUEST, { id: "mira", action: "claim" });
  await t.waitFor(() => assert.equal(observed()?.xp, 15));
  const answer = { id: "reflection", action: "tower" };
  await delay(425);
  room.send(QUEST, answer);
  await t.waitFor(() =>
    assert.equal(
      entries.at(-1)?.error,
      "Stand beside the east stone to compare the reflections."
    )
  );
  await travel("meadow");
  await step(1, landmarks.east);
  const late = await visit(address.port);
  late.room.send(QUEST, { ...answer, target: room.sessionId });
  await t.waitFor(() =>
    assert.equal(
      late.entries.at(-1)?.error,
      "Check your journal for the next step."
    )
  );
  room.send(QUEST, answer);
  room.send(QUEST, answer);
  await t.waitFor(() =>
    assert.equal(entries.at(-1)?.book.chapter?.landmark, "tower")
  );
  await delay(425);
  room.send(QUEST, answer);
  await t.waitFor(() =>
    assert.equal(entries.at(-1)?.error, "Check Mira’s map in your journal.")
  );
  assert.equal(
    entries.filter((entry) => !entry.error && entry.book.chapter?.landmark)
      .length,
    1
  );
  assert.equal(observed()?.xp, 15);
  assert.equal(witness.entries.length, 1);
  assert.equal(witness.entries[0]?.book.mira, "available");
  assert.equal(late.entries.at(-1)?.book.chapter?.landmark, undefined);
  await Promise.all([room.leave(), witness.room.leave(), late.room.leave()]);
});
