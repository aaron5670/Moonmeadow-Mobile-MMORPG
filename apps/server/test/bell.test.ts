import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "@colyseus/sdk";
import type { JournalUpdate, WorldState } from "@rpg/protocol";
import {
  BELL_REPLY,
  CHESTS,
  destination,
  JOURNAL,
  QUEST,
  READY,
  ROOM,
  ROUTE,
  World,
} from "@rpg/protocol";
import postgres from "postgres";
import { defaults } from "../src/character.ts";
import { runtime } from "../src/runtime.ts";
import { createGameServer } from "../src/server.ts";
import { initialize, storage } from "../src/storage.ts";

const { MOONFALL_TEST_DATABASE: url } = process.env;
test("a shell owner rings for nearby players and keeps the private reply across logins", {
  skip: !url,
}, async (t) => {
  if (!url) {
    return;
  }
  const sql = postgres(url, { max: 1, onnotice: () => undefined });
  const rollback = new Error("End bell fixture");
  try {
    await assert.rejects(
      sql.begin(async (tx) => {
        const schema = `bell_${randomUUID().replaceAll("-", "")}`;
        await initialize(tx, schema);
        const store = await storage(tx, schema);
        const origin = "http://127.0.0.1:5173";
        const game = runtime(store, origin);
        const server = createGameServer(game);
        await server.listen(0, "127.0.0.1");
        try {
          const address = server.transport.server?.address();
          assert.ok(address && typeof address === "object");
          const endpoint = `http://127.0.0.1:${address.port}`;
          async function account(name: string) {
            const response = await game.auth.start(new Headers({ origin }), {
              action: "guest",
              look: { ...defaults(0), name },
            });
            const cookie = response.headers.get("set-cookie")?.split(";")[0];
            assert.ok(cookie);
            const headers = { origin, cookie };
            const id = await game.auth.authenticate(new Headers(headers));
            assert.ok(id);
            return { id, client: new Client(endpoint, { headers }) };
          }
          async function join(peer: Client) {
            const room = await peer.joinOrCreate<WorldState>(ROOM, {}, World);
            room.onMessage("*", () => undefined);
            const entries: JournalUpdate[] = [];
            const rings: unknown[] = [];
            room.onMessage<JournalUpdate>(JOURNAL, (entry) =>
              entries.push(entry)
            );
            room.onMessage<unknown>(BELL_REPLY, (reply) => rings.push(reply));
            room.send(READY, true);
            await t.waitFor(() => assert.ok(entries.length));
            return { room, entries, rings };
          }
          const { id, client } = await account("Birch");
          const actor = await store.claim(id);
          assert.ok(await store.treasure(id, actor.writer, CHESTS[0]));
          assert.ok(
            await store.saveJournal(
              id,
              actor.writer,
              actor.journal,
              { ...actor.journal, bram: "done" },
              25
            )
          );
          const owner = await join(client);
          const witness = await join((await account("Rue")).client);
          const distant = await join((await account("Oak")).client);
          for (const { room } of [owner, witness]) {
            room.send(ROUTE, "bram");
          }
          await t.waitFor(() => {
            for (const { room } of [owner, witness]) {
              assert.equal(
                witness.room.state.players.get(room.sessionId)?.x,
                destination("bram")
              );
            }
          });
          const answer = { id: "bell", notes: ["star", "wave", "moon"] };
          witness.room.send(QUEST, answer);
          distant.room.send(QUEST, { ...answer, target: owner.room.sessionId });
          await t.waitFor(() => {
            assert.equal(
              witness.entries.at(-1)?.error,
              "Find the Gloom shell in the first chest in Crystal Hollow."
            );
            assert.equal(
              distant.entries.at(-1)?.error,
              "Check your journal for the next step."
            );
          });
          owner.room.send(QUEST, answer);
          owner.room.send(QUEST, answer);
          await t.waitFor(() => {
            assert.equal(owner.entries.at(-1)?.book.chapter?.bell, true);
            assert.deepEqual(witness.rings, [true]);
          });
          await owner.room.leave();
          const back = await join(client);
          assert.equal(back.entries[0]?.book.chapter?.bell, true);
          back.room.send(QUEST, answer);
          await t.waitFor(() => assert.ok(back.entries.at(-1)?.error));
          assert.deepEqual(back.rings, []);
          assert.deepEqual(witness.rings, [true]);
          assert.deepEqual(distant.rings, []);
          assert.equal(witness.entries.length, 2);
          assert.equal(witness.entries.at(-1)?.book.chapter?.bell, undefined);
          await Promise.all([
            back.room.leave(),
            witness.room.leave(),
            distant.room.leave(),
          ]);
          const saved = await store.claim(id);
          assert.equal(saved.inventory.shell, 1);
          assert.equal(saved.xp, 35);
        } finally {
          await server.gracefullyShutdown(false);
        }
        throw rollback;
      }),
      rollback
    );
  } finally {
    await sql.end();
  }
});
