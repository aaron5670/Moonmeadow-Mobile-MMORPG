import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { CHESTS } from "@rpg/protocol";
import postgres from "postgres";
import { defaults } from "../src/character.ts";
import { homesteads } from "../src/farm.ts";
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
      assert.equal((await auth.start(new Headers(), {})).status, 403);
      const look = { ...defaults(0), name: "Nova" };
      const response = await auth.start(new Headers({ origin }), {
        action: "guest",
        look,
      });
      assert.equal(
        (
          await auth.start(new Headers({ origin }), {
            action: "guest",
            look: { ...look, name: "nOVA" },
          })
        ).status,
        409
      );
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
        (await auth.start(headers, { action: "session" })).headers.has(
          "set-cookie"
        ),
        false
      );
      const first = await store.claim(id);

      assert.deepEqual(first.look, look);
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
      const core = randomUUID();
      assert.equal(await restored.reward(id, winner.writer, core, true), 1);
      assert.equal(
        await restored.reward(id, winner.writer, core, true),
        undefined
      );
      const bag = await restored.gathering.inventory(id);
      const crafted = await fresh.apply(
        { action: "craft", item: "lunar" },
        node,
        bag,
        winner
      );
      assert.equal(typeof crafted, "object");
      const kit = {
        weapon: "lunar",
        armor: "",
        strength: 1,
        vitality: 1,
      } as const;
      assert.equal(await restored.saveProfile(id, owner.writer, kit), false);
      assert.equal(await restored.saveProfile(id, winner.writer, kit), true);
      const saved = await (await storage(tx, schema)).claim(id);
      assert.equal(saved.xp, 40);
      assert.deepEqual(saved.profile, kit);
      assert.equal(saved.inventory.lunar, 1);
      assert.equal(saved.inventory.core, undefined);
      assert.equal(saved.inventory.crystal, undefined);
      const [, vault] = CHESTS;
      assert.equal(await restored.treasure(id, winner.writer, vault), false);
      assert.equal(await restored.treasure(id, saved.writer, vault), true);
      assert.equal(await restored.treasure(id, saved.writer, vault), false);
      const again = await restored.claim(id);
      assert.equal(again.inventory.thorn, 1);
      assert.equal(again.xp, 100);
      assert.equal(await restored.treasure(id, again.writer, vault), false);
      const active = { ...again.journal, elara: "active" as const };
      const done = { ...active, elara: "done" as const };
      assert.equal(
        await restored.saveJournal(id, saved.writer, again.journal, active, 0),
        false
      );
      assert.equal(
        await restored.saveJournal(id, again.writer, again.journal, active, 0),
        true
      );
      assert.equal(
        await restored.saveJournal(id, again.writer, active, done, 60),
        true
      );
      assert.equal(
        await restored.saveJournal(id, again.writer, active, done, 60),
        false
      );
      const questSave = await restored.claim(id);
      assert.deepEqual(questSave.journal, done);
      assert.equal(questSave.xp, 160);
      const purchase = {
        bag: { ...questSave.inventory, gold: 7, potion: 2, lining: 1, bram: 3 },
      };
      assert.equal(
        await restored.workshop.save(questSave, questSave.inventory, purchase),
        true
      );
      assert.equal(
        await restored.workshop.save(questSave, questSave.inventory, purchase),
        false
      );
      const shopper = await restored.claim(id);
      assert.deepEqual(shopper.inventory, purchase.bag);
      assert.equal(
        await restored.workshop.save(questSave, shopper.inventory, { bag: {} }),
        false
      );
      const farms = homesteads(restored.workshop);
      const deed = await farms.apply(
        shopper,
        shopper.inventory,
        { action: "claim", plot: 1 },
        "Nova",
        5
      );
      assert.deepEqual(deed, { ...shopper.inventory, deed: 1 });
      assert.deepEqual(
        await farms.apply(
          shopper,
          deed,
          { action: "plant", plot: 1, bed: "left", crop: "carrot" },
          "Nova",
          6
        ),
        deed
      );
      const reloaded = await storage(tx, schema);
      const gardener = await reloaded.claim(id);
      assert.equal(gardener.inventory.deed, 1);
      const [plot] = reloaded.workshop.plots;
      assert.ok(plot);
      assert.equal(plot.garden.left, "carrot");
      // Another process may have loaded an empty registry before the deed was issued.
      const hash = randomUUID();
      await restored.issue(hash, defaults(1), null);
      const visitorId = (await restored.session(hash))?.id;
      assert.ok(visitorId);
      const visitor = await restored.claim(visitorId);
      const remote = homesteads(restored.workshop);
      const rejected = await remote.apply(
        visitor,
        visitor.inventory,
        { action: "claim", plot: 1 },
        "Pip",
        8
      );
      assert.equal(typeof rejected, "string");
      assert.deepEqual(await restored.gathering.inventory(visitorId), {});
      assert.equal(
        await reloaded.workshop.save(gardener, deed, {
          bag: {},
          planting: { ...plot, plot: 2, revision: 0 },
        }),
        false
      );
      const water = { action: "water", plot: 1, bed: "left" } as const;
      const persistent = homesteads(reloaded.workshop);
      assert.deepEqual(
        await persistent.apply(gardener, deed, water, "Nova", 10),
        deed
      );
      assert.equal(
        await reloaded.workshop.save(gardener, deed, {
          bag: {},
          planting: plot,
        }),
        false
      );
      const ripe = await homesteads((await storage(tx, schema)).workshop).apply(
        gardener,
        deed,
        { ...water, action: "harvest" },
        "Nova",
        200
      );
      assert.deepEqual(ripe, { ...deed, carrot: 2 });
      // A stale pre-harvest registry cannot mint another stack, even with a fresh inventory.
      assert.equal(
        typeof (await persistent.apply(
          gardener,
          ripe,
          { ...water, action: "harvest" },
          "Nova",
          201
        )),
        "string"
      );
      assert.deepEqual((await restored.claim(id)).inventory, ripe);
      assert.equal(next.look.name, "Nova");
      assert.deepEqual(next.position, { x: 4104, y: 384 });
      assert.equal(
        await store.checkpoint(id, first.writer, { x: 0, y: 0 }),
        false
      );
      assert.equal(await store.valid(id, first.writer), false);

      const password = randomUUID();
      const upgraded = await auth.start(headers, {
        action: "upgrade",
        password,
      });
      assert.equal(upgraded.status, 200);
      assert.equal(await auth.authenticate(headers), undefined);
      const authenticated = (res: Response) =>
        new Headers({
          origin,
          cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "",
        });
      const upgradedHeaders = authenticated(upgraded);
      assert.equal(await auth.authenticate(upgradedHeaders), id);
      assert.equal(
        (await auth.start(upgradedHeaders, { action: "upgrade", password }))
          .status,
        403
      );
      const login = await auth.start(new Headers({ origin }), {
        action: "login",
        name: "NOVA",
        password,
      });
      const signedIn = authenticated(login);
      assert.equal(await auth.authenticate(signedIn), id);
      assert.equal(await auth.authenticate(upgradedHeaders), undefined);
      const returned = await restored.claim(id);
      assert.deepEqual(returned.inventory, ripe);
      assert.deepEqual(returned.look, look);
      await tx`update ${tx(`${schema}.guests`)} set expires_at=now()-interval '1 second'`;
      assert.equal(await auth.authenticate(signedIn), undefined);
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
