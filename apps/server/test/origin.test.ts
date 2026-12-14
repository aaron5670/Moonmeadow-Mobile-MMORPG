import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@colyseus/sdk";
import type { JournalUpdate, WorldState } from "@rpg/protocol";
import { JOURNAL, JUMP, MOVE, QUEST, READY, ROOM, World } from "@rpg/protocol";
import { defaults } from "../src/character.ts";
import { previewAccounts } from "../src/preview.ts";
import { createGameServer } from "../src/server.ts";

test("the pond observes a real jump and saves only the actor's chapter", async (t) => {
  const server = createGameServer(undefined, previewAccounts("test"));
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
  async function join(client: Client) {
    const room = await client.joinOrCreate<WorldState>(ROOM, {}, World);
    room.reconnection.enabled = false;
    const entries: JournalUpdate[] = [];
    room.onMessage<JournalUpdate>(JOURNAL, (update) => entries.push(update));
    room.onMessage("*", () => undefined);
    room.send(READY, true);
    const next = () =>
      t.waitFor(
        () => {
          const entry = entries.shift();
          assert.ok(entry);
          return entry;
        },
        { interval: 10, timeout: 3000 }
      );
    return { room, entries, next, chapter: (await next()).book.chapter };
  }
  const guest = await account("Waterlily");
  const a = await join(guest);
  const b = await join(await account("Birch"));
  assert.equal(a.chapter?.origin, "jump");
  a.room.send(QUEST, { id: "origin", action: "inspect", x: 4136 });
  assert.equal((await a.next()).error, "Check your journal for the next step.");
  b.room.send(QUEST, { id: "origin", action: "inspect" });
  assert.equal(
    (await b.next()).error,
    "Check The Falling Star in your journal."
  );
  a.room.send(JUMP, "true");
  a.room.send(MOVE, { axis: 0, seq: 1, jump: true });
  assert.equal((await a.next()).book.chapter?.origin, "inspect");
  const actor = () => b.room.state.players.get(a.room.sessionId);
  await t.waitFor(() => assert.equal(actor()?.grounded, false));
  await t.waitFor(() => assert.equal(actor()?.grounded, true));
  assert.deepEqual(b.entries, []);
  await a.room.leave();
  const back = await join(guest);
  assert.equal(back.chapter?.origin, "inspect");
  const intent = { id: "origin", action: "inspect" };
  back.room.send(QUEST, intent);
  back.room.send(QUEST, intent);
  const replies = [await back.next(), await back.next()];
  assert.equal(
    replies.filter(
      (entry) => !entry.error && entry.book.chapter?.origin === "done"
    ).length,
    1
  );
  await back.room.leave();
  const returning = await join(guest);
  assert.equal(returning.chapter?.origin, "done");
  const late = await join(await account("Wren"));
  assert.equal(late.chapter?.origin, "jump");
  late.room.send(QUEST, {
    id: "lumi",
    action: "food",
    target: returning.room.sessionId,
  });
  assert.equal(
    (await late.next()).error,
    "Check your journal for the next step."
  );
  returning.room.send(QUEST, { id: "lumi", action: "reflection" });
  assert.equal((await returning.next()).book.chapter?.lumi, "reflection");
  const watched = () => b.room.state.players.get(returning.room.sessionId);
  await t.waitFor(() => assert.equal(watched()?.happy, true));
  assert.equal(
    JSON.stringify(b.room.state.toJSON()).includes("reflection"),
    false
  );
  assert.deepEqual(late.entries, []);
  await t.waitFor(() => assert.equal(watched()?.happy, false), {
    timeout: 3000,
  });
  returning.room.send(QUEST, { id: "lumi", action: "food" });
  assert.equal(
    (await returning.next()).error,
    "Lumi remembers your first choice."
  );
  await returning.room.leave();
  const again = await join(guest);
  assert.equal(again.chapter?.lumi, "reflection");
  again.room.send(QUEST, { id: "origin", action: "replay" });
  assert.equal((await again.next()).book.chapter?.lumi, "reflection");
  assert.deepEqual(b.entries, []);
  await Promise.all([b.room.leave(), late.room.leave(), again.room.leave()]);
});
