import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import postgres from "postgres";
import { guests } from "../src/guest.ts";
import { initialize, storage } from "../src/storage.ts";
import { workshop } from "../src/workshop.ts";

const { MOONFALL_TEST_DATABASE: url } = process.env;
test("isolated PostgreSQL guest, stale writer protection and world recovery", {
  skip: !url,
}, async () => {
  if (!url) {
    return;
  }
  const sql = postgres(url, {
    max: 1,
    onnotice: () => undefined,
    connect_timeout: 5,
  });
  const rollback = new Error("rollback isolated fixture");
  try {
    await sql.begin(async (tx) => {
      const schema = `test_${randomUUID().replaceAll("-", "")}`;
      await initialize(tx, schema);
      await initialize(tx, schema);
      const store = await storage(tx, schema);
      const origin = "https://test.invalid";
      const auth = guests(store, origin);
      assert.equal((await auth.start(new Headers())).status, 403);
      const response = await auth.start(new Headers({ origin }));
      const cookie = response.headers.get("set-cookie");
      assert.ok(
        cookie?.includes("Secure") &&
          cookie.includes("HttpOnly") &&
          cookie.includes("SameSite=Strict")
      );
      const headers = new Headers({
        origin,
        cookie: cookie?.split(";")[0] ?? "",
      });
      const id = await auth.authenticate(headers);
      assert.ok(id);
      assert.equal(
        await auth.authenticate(
          new Headers({ origin, cookie: "__Host-moonfall=invalid" })
        ),
        undefined
      );
      assert.equal(
        (await auth.start(headers)).headers.has("set-cookie"),
        false
      );
      const first = await store.claim(id);
      const look = { ...first.look, name: "Nova" };
      assert.equal(await store.dress(id, first.writer, look), "");
      assert.ok(await store.checkpoint(id, first.writer, { x: 4104, y: 384 }));
      assert.ok(await store.switchLamp(id, first.writer, 1, 0));
      assert.equal(await store.switchLamp(id, first.writer, 1, 0), false);
      const now = Date.now();
      const drop = randomUUID();
      const node = 24 * 512 + 256;
      const resources = store.gathering;
      assert.ok(await resources.harvest(first, node, drop, now + 6000, now));
      assert.equal(
        await resources.harvest(first, node, randomUUID(), now + 6000, now),
        false
      );
      // Simulate the original column layout with an outstanding pickup.
      await tx`alter table ${tx(`${schema}.harvests`)} rename column token to "drop"`;
      await initialize(tx, schema);
      const reopened = await storage(tx, schema);
      assert.equal(reopened.level.lights, 2);
      assert.equal(reopened.level.revision, 1);
      const next = await reopened.claim(id);
      assert.equal(reopened.activeHarvests[0]?.drop, drop);
      assert.equal(
        await reopened.gathering.collect(first, node, drop, now, "fiber"),
        undefined
      );
      assert.equal(
        await reopened.gathering.collect(
          next,
          node,
          randomUUID(),
          now,
          "fiber"
        ),
        undefined
      );
      assert.equal(
        await reopened.gathering.collect(next, node, drop, now, "fiber"),
        1
      );
      assert.equal(
        await reopened.gathering.collect(next, node, drop, now, "fiber"),
        undefined
      );
      const later = randomUUID();
      assert.ok(
        await reopened.gathering.harvest(
          next,
          node,
          later,
          now + 12_000,
          now + 6000
        )
      );
      assert.equal(
        await reopened.gathering.collect(next, node, drop, now + 6001, "fiber"),
        undefined
      );
      assert.equal(
        await reopened.gathering.collect(
          next,
          node,
          later,
          now + 6001,
          "fiber"
        ),
        2
      );
      const bench = workshop(reopened.level, reopened.workshop);
      const craft = { action: "craft", item: "banner" } as const;
      const place = { action: "place", item: "banner" } as const;
      const before = { fiber: 2 };
      assert.equal(
        typeof (await bench.apply(craft, node, before, first)),
        "string"
      );
      const made = await bench.apply(craft, node, before, next);
      assert.deepEqual(made, { fiber: 1, banner: 1 });
      assert.equal(
        typeof (await bench.apply(craft, node, before, next)),
        "string"
      );
      assert.deepEqual(await bench.apply(place, node, made, next), {
        fiber: 1,
      });
      const restored = await storage(tx, schema);
      assert.equal(restored.workshop.initial[0]?.item, "banner");
      const owner = await restored.claim(id);
      assert.deepEqual(owner.inventory, { fiber: 1 });
      const fresh = workshop(restored.level, restored.workshop);
      assert.deepEqual(
        await fresh.apply({ action: "pack" }, node, owner.inventory, owner),
        made
      );
      assert.deepEqual(await restored.gathering.inventory(id), made);
      assert.equal((await storage(tx, schema)).workshop.initial.length, 0);
      const prize = randomUUID();
      assert.equal(await restored.reward(id, first.writer, prize), undefined);
      assert.equal(await restored.reward(id, owner.writer, prize), 1);
      assert.equal(await restored.reward(id, owner.writer, prize), undefined);
      const winner = await (await storage(tx, schema)).claim(id);
      assert.equal(winner.xp, 10);
      assert.equal(winner.inventory.crystal, 1);
      assert.equal(next.look.name, "Nova");
      assert.deepEqual(next.position, { x: 4104, y: 384 });
      assert.equal(
        await store.checkpoint(id, first.writer, { x: 0, y: 0 }),
        false
      );
      assert.equal(await store.valid(id, first.writer), false);
      assert.ok(await store.dress(id, first.writer, first.look));
      await tx`update ${tx(`${schema}.guests`)} set expires_at=now()-interval '1 second'`;
      assert.equal(await auth.authenticate(headers), undefined);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) {
      throw error;
    }
  } finally {
    await sql.end();
  }
});
