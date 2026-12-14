import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "@colyseus/sdk";
import type { Journal, JournalUpdate, WorldState } from "@rpg/protocol";
import {
  bellPattern,
  crossing,
  DEPTH,
  destination,
  FLOOR,
  gateX,
  guides,
  JOURNAL,
  landmarks,
  Player,
  QUEST,
  READY,
  ROOM,
  ROUTE,
  World,
} from "@rpg/protocol";
import postgres from "postgres";
import { defaults } from "../src/character.ts";
import { adventures } from "../src/quests.ts";
import { runtime } from "../src/runtime.ts";
import { createGameServer } from "../src/server.ts";
import { initialize, storage } from "../src/storage.ts";

const veteran: Journal = {
  mira: "done",
  bram: "done",
  elara: "done",
  west: true,
  east: true,
};
const combine = { id: "shore", action: "combine" };

for (const order of ["mbe", "meb", "bem", "bme", "emb", "ebm"]) {
  test(`a veteran can follow the traces without an event · ${order}`, async () => {
    const hero = new Player();
    Object.assign(hero, {
      hp: 100,
      grounded: true,
      x: crossing.site,
      y: DEPTH,
      xp: 100,
    });
    let now = 0;
    let fail = false;
    const replies: JournalUpdate[] = [];
    const quests = adventures(
      hero,
      veteran,
      (_before, _next, xp) => {
        assert.equal(xp, 0);
        return Promise.resolve(!fail);
      },
      (entry) => replies.push(entry)
    );
    const act = async (x: number, y: number, raw: unknown) => {
      Object.assign(hero, { x, y });
      now += 250;
      quests.act(raw, { shell: 1, thorn: 1 }, now);
      return await quests.flush();
    };
    const tryShore = () => act(crossing.site, DEPTH, combine);
    await tryShore();
    assert.equal(
      replies.at(-1)?.error,
      "Find the map, bell and compass clues first."
    );
    const follow = async (id: string) => {
      if (id === "m") {
        await act(landmarks.east, FLOOR, { id: "reflection", action: "tower" });
      } else if (id === "b") {
        await act(guides.bram.x, 320, { id: "bell", notes: bellPattern });
      } else {
        await act(gateX, FLOOR, { id: "sprout", action: "examine" });
        await tryShore();
        assert.equal(quests.current().chapter?.shore, undefined);
        await act(guides.elara.x, 320, { id: "sprout", action: "window" });
      }
    };
    await follow(order.charAt(0));
    await follow(order.charAt(1));
    await follow(order.charAt(2));
    await act(crossing.lookout, DEPTH, combine);
    assert.equal(
      replies.at(-1)?.error,
      "Stand by the lantern at Willowbrook crossing."
    );
    fail = true;
    assert.equal(await tryShore(), false);
    assert.equal(quests.current().chapter?.shore, undefined);
    fail = false;
    assert.equal(await tryShore(), true);
    assert.equal(quests.current().chapter?.shore, "traces");
    assert.equal(await tryShore(), undefined);
    assert.equal(hero.xp, 100);
  });
}
const { MOONFALL_TEST_DATABASE: url } = process.env;
test("two new guests solve independently before and after the hill victory", {
  skip: !url,
}, async (t) => {
  if (!url) {
    return;
  }
  const sql = postgres(url, { max: 1, onnotice: () => undefined });
  const rollback = new Error("End shore fixture");
  try {
    await assert.rejects(
      sql.begin(async (tx) => {
        const schema = `shore_${randomUUID().replaceAll("-", "")}`;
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

          async function prepared(name: string) {
            const peer = await account(name);
            const first = await store.claim(peer.id);
            assert.ok(
              await store.saveJournal(
                peer.id,
                first.writer,
                first.journal,
                {
                  ...veteran,
                  chapter: {
                    version: 1,
                    origin: "done",
                    paused: false,
                    bell: true,
                    landmark: "tower",
                    sprout: "garden",
                  },
                },
                100
              )
            );
            const joined = await join(peer.client);
            joined.room.send(ROUTE, "crossing");
            await t.waitFor(() =>
              assert.equal(
                joined.room.state.players.get(joined.room.sessionId)?.x,
                destination("crossing")
              )
            );
            return { ...peer, ...joined };
          }
          const first = await prepared("Moss");
          const second = await prepared("Fern");
          const late = await join((await account("Oak")).client);
          late.room.send(QUEST, {
            ...combine,
            shore: "aftermath",
            target: second.room.sessionId,
          });
          first.room.send(QUEST, combine);
          first.room.send(QUEST, combine);
          await t.waitFor(() => {
            assert.equal(
              late.entries.at(-1)?.error,
              "Check your journal for the next step."
            );
            assert.ok(
              first.entries.some((e) => e.book.chapter?.shore === "traces")
            );
          });
          assert.equal(second.entries.length, 1);
          assert.equal(second.room.state.crossing, 0);
          assert.equal(second.room.state.hillVictory, 0);
          await store.chronicle.finish(randomUUID(), [], 1234);
          await t.waitFor(() =>
            assert.equal(second.room.state.hillVictory, 1234)
          );
          second.room.send(QUEST, combine);
          await t.waitFor(() =>
            assert.equal(
              second.entries.at(-1)?.book.chapter?.shore,
              "aftermath"
            )
          );
          assert.equal(
            first.entries.filter(
              (entry) => !entry.error && entry.book.chapter?.shore
            ).length,
            1
          );
          assert.equal(late.entries.length, 2);
          assert.equal(
            JSON.stringify(late.room.state.toJSON()).includes('"shore"'),
            false
          );
          await Promise.all([
            first.room.leave(),
            second.room.leave(),
            late.room.leave(),
          ]);
          const back = await join(first.client);
          await t.waitFor(() =>
            assert.equal(back.room.state.hillVictory, 1234)
          );
          assert.equal(back.entries[0]?.book.chapter?.shore, "traces");
          assert.equal((await store.chronicle.book(first.id)).seals, 0);
          assert.equal((await store.chronicle.book(second.id)).pending, null);
          await back.room.leave();
          assert.equal(
            (await store.claim(second.id)).journal.chapter?.shore,
            "aftermath"
          );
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
