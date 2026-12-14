import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import postgres from "postgres";
import { defaults } from "../src/character.ts";
import { newGarden } from "../src/farm.ts";
import type { HomeStore } from "../src/home-storage.ts";
import { memoryHomes } from "../src/home-storage.ts";
import { initialize, storage } from "../src/storage.ts";

const { MOONFALL_TEST_DATABASE: url } = process.env;

async function directoryChecks(
  homes: HomeStore,
  viewer: { id: string; writer: string }
) {
  const browse = { action: "list", mode: "browse" } as const;
  const page = await homes.list(viewer.id, browse);
  assert.equal(page.length, 12);
  const last = page.at(-1);
  assert.ok(last);
  const tail = await homes.list(viewer.id, { ...browse, after: last.id });
  assert.equal(tail.length, 1);
  const keys = [...page, ...tail].map(({ id }) => id);
  assert.deepEqual(
    keys,
    [...new Set(keys)].sort((a, b) => a.localeCompare(b))
  );
  for (const [index, entry] of page.slice(0, 7).entries()) {
    // biome-ignore lint/performance/noAwaitInLoops: Ordered requests share a single PostgreSQL transaction and its nested savepoints.
    assert.equal(await homes.favorite(viewer, entry.id, true), index < 6);
  }
  const favorites = await homes.list(viewer.id, {
    ...browse,
    mode: "favorites",
  });
  assert.equal(favorites.length, 6);
  const walk = { ...browse, mode: "walk" } as const;
  const lanterns = await homes.list(viewer.id, walk);
  assert.equal(lanterns.length, 12);
  assert.deepEqual(lanterns, await homes.list(viewer.id, walk));
  assert.equal(new Set(lanterns.map(({ id }) => id)).size, 12);
  assert.ok(lanterns.slice(0, 6).every(({ pinned }) => pinned));
  const random = await homes.list(viewer.id, { ...browse, mode: "random" });
  assert.equal(random.length, 1);
  const [first] = favorites;
  assert.ok(first);
  assert.ok(await homes.favorite(viewer, first.id, false));
  assert.equal(
    (await homes.list(viewer.id, { ...browse, mode: "favorites" })).length,
    5
  );
}

test("preview homes isolate snapshots, bound discovery and remove private favorites", async () => {
  const homes = memoryHomes();
  const viewer = { id: "traveler", writer: "traveler" };
  await Promise.all(
    Array.from({ length: 13 }, async (_, i) => {
      const id = randomUUID();
      const actor = { id, writer: id };
      const [created, retry] = await Promise.all([
        homes.create(actor, `Fern${i}`, "public"),
        homes.create(actor, `Fern${i}`, "private"),
      ]);
      assert.ok(created);
      assert.deepEqual(created, retry);
      created.garden.bench = true;
      assert.equal((await homes.get(created.id))?.garden.bench, false);
      assert.equal(await homes.save(viewer, {}, {}, created), false);
      assert.ok(await homes.save(actor, {}, {}, created));
      assert.equal(await homes.save(actor, {}, {}, created), false);
    })
  );
  await directoryChecks(homes, viewer);
  const query = { action: "list", mode: "favorites" } as const;
  const [pin] = await homes.list(viewer.id, query);
  assert.ok(pin);
  const first = await homes.get(pin.id);
  assert.ok(first);
  const actor = { id: first.owner, writer: first.owner };
  assert.ok(await homes.settings(actor, { ...first, visibility: "private" }));
  assert.equal(await homes.settings(actor, first), false);
  assert.equal((await homes.list(viewer.id, query)).length, 4);
  assert.equal(await homes.favorite(viewer, pin.id, true), false);
});

test("PostgreSQL supports a fourteenth home and paged, bounded discovery", {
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
  const rollback = new Error("Rollback isolated rehearsal");
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  try {
    await sql.begin(async (tx) => {
      await initialize(tx, schema);
      const store = await storage(tx, schema);
      const guests = tx(`${schema}.guests`);
      await tx`insert into ${guests}(session_hash,world_id,look,name_key,expires_at)
        select i::text,'maanweide',${tx.json({ ...defaults(0) })}::jsonb||jsonb_build_object('name','Fern'||i),
          'fern'||i,now()+interval '1 day' from generate_series(1,13) i`;
      await tx`insert into ${tx(`${schema}.homes`)}(owner,world_id,garden)
        select id,world_id,${tx.json(newGarden("Fern"))} from ${guests}`;
      const hash = randomUUID();
      assert.ok(await store.issue(hash, defaults(14), null));
      const guest = await store.session(hash);
      assert.ok(guest);
      const account = await store.claim(guest.id);
      const home = await store.homes.create(
        account,
        account.look.name,
        "private"
      );
      assert.ok(home);
      assert.equal(home.visibility, "private");
      await directoryChecks(store.homes, account);
      const [pin] = await store.homes.list(account.id, {
        action: "list",
        mode: "favorites",
      });
      assert.ok(pin);
      const target = await store.homes.get(pin.id);
      assert.ok(target);
      const person = { id: target.owner, name: target.name };
      assert.equal(
        await store.homes.blocks.change(
          { ...account, writer: randomUUID() },
          person,
          true
        ),
        undefined
      );
      assert.equal(store.homes.blocks.denied(account.id, person.id), false);
      const actor = { ...account, name: account.look.name };
      assert.equal(
        await store.homes.friends.change(
          { ...actor, writer: randomUUID() },
          person,
          true
        ),
        false
      );
      assert.ok(await store.homes.friends.change(actor, person, true));
      assert.ok(await store.homes.friends.visibility(actor, false));
      const savedFriends = (await storage(tx, schema)).homes.friends;
      assert.deepEqual(savedFriends.list(actor.id), [person]);
      assert.deepEqual(savedFriends.list(person.id), [
        { id: account.id, name: actor.name },
      ]);
      assert.equal(savedFriends.visible(actor.id), false);
      assert.ok(await store.homes.blocks.change(account, person, true));
      const restart = await storage(tx, schema);
      assert.equal(restart.homes.blocks.denied(person.id, account.id), true);
      assert.deepEqual(restart.homes.friends.list(actor.id), []);
      assert.equal(
        await restart.homes.friends.change(actor, person, true),
        false
      );
      assert.deepEqual(
        await restart.homes.list(account.id, {
          action: "list",
          mode: "browse",
          name: person.name,
        }),
        []
      );
      assert.equal(await restart.homes.favorite(account, pin.id, true), false);
      assert.ok(await restart.homes.blocks.change(account, person, false));
      const [entry] = await restart.homes.list(account.id, {
        action: "list",
        mode: "browse",
        name: person.name,
      });
      assert.equal(entry?.pinned, false);
      const restored = await restart.homes.own(guest.id);
      assert.deepEqual(restored?.garden, newGarden(account.look.name));
      assert.equal(restored?.id, home.id);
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

test("failed block keeps consent, a successful block removes pins and discovery in both directions", async () => {
  const homes = memoryHomes();
  const a = { id: "one", writer: "one", name: "One" };
  const b = { id: "two", writer: "two", name: "Two" };
  const left = await homes.create(a, a.name, "public");
  const right = await homes.create(b, b.name, "public");
  assert.ok(left && right);
  assert.ok(await homes.favorite(a, right.id, true));
  assert.ok(await homes.favorite(b, left.id, true));
  assert.equal(
    await homes.blocks.change({ ...a, writer: "stale" }, b, true),
    undefined
  );
  assert.equal(homes.blocks.denied(a.id, b.id), false);
  assert.ok(await homes.blocks.change(a, b, true));
  assert.equal(homes.blocks.denied(b.id, a.id), true);
  assert.equal(await homes.favorite(b, left.id, true), false);
  await Promise.all(
    (["browse", "random", "walk", "favorites"] as const).map((mode) =>
      Promise.all(
        [a, b].map(async (actor) =>
          assert.deepEqual(
            await homes.list(actor.id, { action: "list", mode }),
            []
          )
        )
      )
    )
  );
  assert.ok(await homes.blocks.change(b, a, true));
  assert.ok(await homes.blocks.change(a, b, false));
  assert.equal(homes.blocks.denied(a.id, b.id), true);
  assert.ok(await homes.blocks.change(b, a, false));
  assert.equal(homes.blocks.denied(a.id, b.id), false);
  await Promise.all(
    [a, b].map(async (actor) => {
      const [entry] = await homes.list(actor.id, {
        action: "list",
        mode: "random",
      });
      assert.equal(entry?.pinned, false);
    })
  );
});

test("a block racing friendship removes consent in both directions", async () => {
  const { blocks, friends } = memoryHomes();
  const a = { id: "a", writer: "a", name: "Rosa" };
  const b = { id: "b", writer: "b", name: "Juniper" };
  await Promise.all([friends.change(a, b, true), blocks.change(b, a, true)]);
  assert.deepEqual(friends.list(a.id), []);
  assert.deepEqual(friends.list(b.id), []);
  assert.equal(await friends.change(a, b, true), false);
  assert.ok(await blocks.change(b, a, false));
  assert.deepEqual(friends.list(a.id), []);
});
