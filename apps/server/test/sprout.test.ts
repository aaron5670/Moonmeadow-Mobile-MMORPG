import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { matchMaker } from "@colyseus/core";
import { Client } from "@colyseus/sdk";
import type { JournalUpdate, WorldState } from "@rpg/protocol";
import {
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
test("pollen survives room disposal and planting stays personal", {
  skip: !url,
}, async (t) => {
  if (!url) {
    return;
  }
  const sql = postgres(url, { max: 1, onnotice: () => undefined });
  const rollback = new Error("End sprout fixture");
  try {
    await assert.rejects(
      sql.begin(async (tx) => {
        const schema = `sprout_${randomUUID().replaceAll("-", "")}`;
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
            room.onMessage<JournalUpdate>(JOURNAL, (entry) =>
              entries.push(entry)
            );
            room.send(READY, true);
            await t.waitFor(() => assert.ok(entries.length));
            return { room, entries };
          }
          const { id, client } = await account("Birch");
          const actor = await store.claim(id);
          assert.ok(await store.treasure(id, actor.writer, CHESTS[1]));
          assert.ok(
            await store.saveProfile(id, actor.writer, {
              ...actor.profile,
              weapon: "thorn",
            })
          );
          assert.ok(
            await store.saveJournal(
              id,
              actor.writer,
              actor.journal,
              { ...actor.journal, elara: "done" },
              60
            )
          );
          const old = await join(client);
          assert.equal(old.entries[0]?.book.chapter?.sprout, undefined);
          await old.room.leave();
          await t.waitFor(async () =>
            assert.equal((await matchMaker.query({ name: ROOM })).length, 0)
          );
          const owner = await join(client);
          assert.notEqual(owner.room.roomId, old.room.roomId);
          const observer = await join((await account("Rue")).client);
          const other = await join((await account("Oak")).client);
          const route = async (target: "hollow" | "elara") => {
            for (const { room } of [owner, observer]) {
              room.send(ROUTE, target);
            }
            await t.waitFor(() => {
              for (const { room } of [owner, observer]) {
                assert.equal(
                  observer.room.state.players.get(room.sessionId)?.x,
                  destination(target)
                );
              }
            });
          };
          await route("hollow");
          assert.equal(owner.room.state.stage, 0);
          const examine = { id: "sprout", action: "examine" };
          other.room.send(QUEST, { ...examine, target: owner.room.sessionId });
          observer.room.send(QUEST, examine);
          owner.room.send(QUEST, examine);
          await t.waitFor(() => {
            assert.equal(
              other.entries.at(-1)?.error,
              "Check your journal for the next step."
            );
            assert.equal(
              observer.entries.at(-1)?.error,
              "Look for the sprout after Elder Bloom or check the pollen at the Hollow gate."
            );
            assert.equal(owner.entries.at(-1)?.book.chapter?.sprout, "carried");
          });
          // Allow the 350 ms travel gate to reopen.
          await delay(400);
          await route("elara");
          const plant = { id: "sprout", action: "garden" };
          owner.room.send(QUEST, plant);
          owner.room.send(QUEST, plant);
          await t.waitFor(() =>
            assert.ok(
              owner.entries.some((e) => e.book.chapter?.sprout === "garden")
            )
          );
          await Promise.all([
            owner.room.leave(),
            observer.room.leave(),
            other.room.leave(),
          ]);
          assert.equal(
            owner.entries.filter(
              (e) => !e.error && e.book.chapter?.sprout === "garden"
            ).length,
            1
          );
          assert.equal(observer.entries.length, 2);
          assert.equal(
            observer.entries.at(-1)?.book.chapter?.sprout,
            undefined
          );
          const saved = await store.claim(id);
          assert.equal(saved.inventory.thorn, 1);
          assert.equal(saved.profile.weapon, "thorn");
          assert.equal(saved.journal.chapter?.sprout, "garden");
          assert.equal(saved.xp, 120);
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
