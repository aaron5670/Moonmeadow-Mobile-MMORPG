import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { Journal } from "@rpg/protocol";
import { blankJournal, CHESTS, firstJournal } from "@rpg/protocol";
import postgres from "postgres";
import { defaults } from "../src/character.ts";
import { cultivate } from "../src/farm.ts";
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

      assert.deepEqual(first.journal, firstJournal());
      const victory = randomUUID();
      await store.chronicle.finish(victory, [id, id], 100);
      assert.equal(
        await store.chronicle.claim(
          { ...first, writer: randomUUID() },
          victory
        ),
        false
      );
      await store.chronicle.claim(first, victory);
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
      await initialize(tx, schema);
      const reopened = await storage(tx, schema);
      assert.equal(reopened.level.lights, 2);
      assert.equal(reopened.level.revision, 1);
      const next = await reopened.claim(id);
      await reopened.chronicle.finish(victory, [randomUUID()], 101);
      assert.equal(reopened.chronicle.latest, 100);
      assert.equal(await reopened.chronicle.claim(next, victory), false);
      assert.deepEqual(await reopened.chronicle.book(id), {
        pending: null,
        seals: 1,
        last: 100,
      });
      const repeat = randomUUID();
      await reopened.chronicle.finish(repeat, [id], 102);
      assert.deepEqual(await reopened.chronicle.book(id), {
        pending: repeat,
        seals: 1,
        last: 100,
      });
      assert.equal(await reopened.chronicle.claim(next, repeat), true);
      assert.deepEqual(await reopened.chronicle.book(id), {
        pending: null,
        seals: 2,
        last: 102,
      });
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
      const { homes } = restored;
      const home = await homes.create(shopper, look.name, "private");
      assert.ok(home);
      assert.equal(home.visibility, "private");
      assert.deepEqual(await homes.create(shopper, look.name, "public"), home);
      assert.equal(
        await homes.create(questSave, look.name, "public"),
        undefined
      );
      assert.deepEqual(
        await homes.list(id, { action: "list", mode: "browse" }),
        []
      );
      const hash = randomUUID();
      await restored.issue(hash, defaults(1), null);
      const visitorId = (await restored.session(hash))?.id;
      assert.ok(visitorId);
      const visitor = await restored.claim(visitorId);
      const search = { action: "list", mode: "browse", name: "NoVa" } as const;
      assert.deepEqual(await homes.list(visitorId, search), []);
      const publicHome = {
        ...home,
        visibility: "public" as const,
        motif: "cherry" as const,
      };
      assert.equal(await homes.settings(visitor, publicHome), false);
      assert.ok(await homes.settings(shopper, publicHome));
      assert.equal(await homes.settings(shopper, home), false);
      assert.ok(await homes.favorite(visitor, home.id, true));
      const listing = [
        { id: home.id, name: look.name, motif: "cherry", pinned: true },
      ];
      assert.deepEqual(await homes.list(visitorId, search), listing);
      assert.deepEqual(
        await homes.list(visitorId, { action: "list", mode: "favorites" }),
        listing
      );
      const planted = {
        ...home,
        garden: {
          ...home.garden,
          left: "carrot" as const,
          leftAt: 10,
          buildings: { "19": "fire" as const },
        },
      };
      assert.equal(await homes.save(visitor, {}, {}, planted), false);
      assert.equal(await homes.save(shopper, {}, {}, planted), false);
      assert.ok(
        await homes.save(shopper, shopper.inventory, shopper.inventory, planted)
      );
      const reloaded = await storage(tx, schema);
      const gardener = await reloaded.claim(id);
      assert.deepEqual(gardener.inventory, shopper.inventory);
      const plot = await reloaded.homes.own(id);
      assert.ok(plot);
      assert.deepEqual(plot.garden, planted.garden);
      assert.equal(plot.revision, home.revision + 1);
      assert.equal(plot.accessRevision, home.accessRevision + 1);
      assert.equal(plot.visibility, "public");
      assert.equal(
        await homes.save(shopper, shopper.inventory, {}, plot),
        false
      );
      const ripe = { ...shopper.inventory, carrot: 2 };
      const harvested = {
        ...plot,
        garden: { ...plot.garden, left: "" as const, leftAt: 0 },
      };
      // Force failure after the garden update and verify both sides rolled back.
      await assert.rejects(
        homes.save(gardener, gardener.inventory, { carrot: 0 }, harvested),
        { code: "23514" }
      );
      assert.deepEqual(await homes.get(plot.id), plot);
      assert.deepEqual(
        await restored.gathering.inventory(id),
        gardener.inventory
      );
      assert.ok(
        await homes.save(gardener, gardener.inventory, ripe, harvested)
      );
      assert.equal(await homes.save(gardener, ripe, {}, harvested), false);
      const householder = await restored.claim(id);
      assert.deepEqual(householder.inventory, ripe);
      const built = await homes.own(id);
      assert.ok(built);
      const stored = cultivate(
        built.garden,
        ripe,
        {
          action: "store",
          item: "carrot",
          deposit: true,
          room: 1,
          revision: built.revision,
        },
        20
      );
      assert.ok(typeof stored !== "string");
      const deposit = { ...built, garden: stored.garden };
      await assert.rejects(
        homes.save(householder, ripe, { carrot: 0 }, deposit),
        {
          code: "23514",
        }
      );
      assert.deepEqual(await homes.own(id), built);
      assert.ok(await homes.save(householder, ripe, stored.bag, deposit));
      assert.equal(
        await homes.save(householder, stored.bag, {}, deposit),
        false
      );
      const reread = await storage(tx, schema);
      assert.deepEqual(
        (await reread.homes.get(built.id))?.garden.cottage.rooms[0]?.chest,
        { carrot: 1 }
      );
      assert.deepEqual(await reread.gathering.inventory(id), stored.bag);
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
      assert.deepEqual(returned.inventory, stored.bag);
      assert.deepEqual(returned.look, look);
      const beam = { ...returned.inventory, timber: 1, bond: 1 };
      assert.ok(
        await restored.workshop.save(returned, returned.inventory, {
          bag: beam,
        })
      );
      const contribution = {
        bag: { ...returned.inventory, built: 1, bond: 1 },
      };
      assert.equal(
        await restored.workshop.save(first, beam, contribution),
        false
      );
      assert.ok(await restored.workshop.save(returned, beam, contribution));
      assert.equal(
        await restored.workshop.save(returned, beam, contribution),
        false
      );
      // A second traveler can build the same span independently.
      assert.ok(
        await restored.workshop.save(visitor, visitor.inventory, {
          bag: { timber: 1 },
        })
      );
      assert.ok(
        await restored.workshop.save(
          visitor,
          { timber: 1 },
          { bag: { built: 1 } }
        )
      );
      const persisted = await storage(tx, schema);
      assert.deepEqual(await persisted.gathering.inventory(visitorId), {
        built: 1,
      });
      assert.deepEqual(
        await persisted.gathering.inventory(id),
        contribution.bag
      );
      const supplies = { built: 1, wood: 2 };
      const remaining = { built: 1, wood: 1 };
      assert.ok(
        await persisted.workshop.save(visitor, { built: 1 }, { bag: supplies })
      );
      const request = { revision: 0, requestId: randomUUID() };
      const site = persisted.crossing;
      assert.equal(
        await site.fit(
          { ...visitor, writer: randomUUID() },
          supplies,
          remaining,
          request
        ),
        false
      );
      assert.equal(await site.read(), 0);
      assert.ok(await site.fit(visitor, supplies, remaining, request));
      // A retry after losing the response cannot reuse the same UUID at the next revision.
      const reopenedSite = (await storage(tx, schema)).crossing;
      assert.equal(reopenedSite.initial, 1);
      assert.equal(
        await reopenedSite.fit(
          visitor,
          remaining,
          { built: 1 },
          { ...request, revision: 1 }
        ),
        false
      );
      assert.equal(await reopenedSite.read(), 1);
      assert.deepEqual(
        await persisted.gathering.inventory(visitorId),
        remaining
      );
      assert.equal((await homes.own(id))?.id, home.id);
      const other = await homes.create(visitor, visitor.look.name, "public");
      assert.ok(other);
      assert.ok(await homes.favorite(returned, other.id, true));
      assert.ok(
        await homes.settings(visitor, { ...other, visibility: "private" })
      );
      assert.equal(await homes.favorite(returned, other.id, true), false);
      assert.deepEqual(
        await homes.list(id, { action: "list", mode: "favorites" }),
        []
      );
      assert.ok(
        await homes.settings(visitor, {
          ...other,
          accessRevision: other.accessRevision + 1,
        })
      );
      assert.deepEqual(
        await homes.list(id, { action: "list", mode: "favorites" }),
        []
      );
      const checkLegacy = async (old: Journal | null) => {
        await tx`update ${tx(`${schema}.guests`)} set journal=${old && tx.json(old)} where id=${id}`;
        const veteran = await persisted.claim(id);
        assert.deepEqual(veteran.journal, old ?? blankJournal());
        const withChapter = {
          ...veteran.journal,
          chapter: firstJournal().chapter,
        };
        assert.ok(
          await persisted.saveJournal(
            id,
            veteran.writer,
            veteran.journal,
            withChapter,
            0
          )
        );
        assert.equal(
          await persisted.saveJournal(
            id,
            veteran.writer,
            veteran.journal,
            withChapter,
            0
          ),
          false
        );
        const legacySave = await (await storage(tx, schema)).claim(id);
        assert.deepEqual(legacySave.journal, withChapter);
        assert.equal(legacySave.xp, veteran.xp);
      };
      await checkLegacy(null);
      await checkLegacy(blankJournal());
      await checkLegacy({ ...blankJournal(), mira: "active", west: true });
      await checkLegacy({
        mira: "done",
        bram: "done",
        elara: "done",
        west: true,
        east: true,
      });
      assert.equal(
        (await auth.start(signedIn, { action: "logout" })).status,
        200
      );
      await tx`update ${tx(`${schema}.guests`)} set expires_at=now()-interval '1 second' where id=${visitorId}`;
      assert.equal(await auth.authenticate(signedIn), undefined);
      // Registration keeps an offline host visible. An expired guest keeps only their save.
      assert.deepEqual(await homes.list(visitorId, search), listing);
      assert.equal((await homes.get(home.id))?.id, home.id);
      assert.equal(await homes.get(other.id), undefined);
      assert.equal(await homes.settings(returned, plot), false);
      assert.equal(await homes.favorite(visitor, home.id, false), false);
      assert.equal(await homes.save(returned, ripe, {}, harvested), false);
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
