import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { SeatReservation } from "@colyseus/sdk";
import { Client } from "@colyseus/sdk";
import type { WorldState } from "@rpg/protocol";
import { HOME, READY, ROOM, TRANSFER, World } from "@rpg/protocol";
import postgres from "postgres";
import { defaults } from "../src/character.ts";
import { guests } from "../src/guest.ts";
import { previewAccounts } from "../src/preview.ts";
import { createGameServer } from "../src/server.ts";
import { initialize, storage } from "../src/storage.ts";

const origin = "http://127.0.0.1:5173";
const fresh = () => new Headers({ origin });
function profile(response: Response) {
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  return new Headers({ origin, cookie });
}
async function issue(response: Response) {
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const result: unknown = await response.json();
  if (
    !result ||
    typeof result !== "object" ||
    !("code" in result) ||
    typeof result.code !== "string"
  ) {
    throw new Error("Missing code");
  }
  return result.code;
}

test("a guest upgrades, replaces and revokes codes, then only one reset wins", async () => {
  const auth = previewAccounts("test");
  const password = randomUUID();
  const look = { ...defaults(0), name: "Bramble" };
  const guest = profile(await auth.start(fresh(), { action: "guest", look }));
  const create = { action: "issueCode", password };
  assert.equal((await auth.start(guest, create)).status, 401);
  const owner = profile(
    await auth.start(guest, { action: "upgrade", password })
  );
  const id = await auth.authenticate(owner);
  assert.ok(id);
  assert.equal(
    (await auth.start(owner, { ...create, password: randomUUID() })).status,
    401
  );
  const first = await issue(await auth.start(owner, create));
  const second = await issue(await auth.start(owner, create));
  const reset = {
    action: "recover",
    name: look.name,
    password: randomUUID(),
    code: first,
  };
  assert.equal((await auth.start(fresh(), reset)).status, 401);
  assert.equal(
    (await auth.start(owner, { action: "revokeCode", password })).status,
    200
  );
  assert.equal(
    (await auth.start(fresh(), { ...reset, code: second })).status,
    401
  );
  reset.code = await issue(await auth.start(owner, create));
  const results = await Promise.all([
    auth.start(fresh(), reset),
    auth.start(fresh(), reset),
  ]);
  assert.deepEqual(
    results.map((r) => r.status).sort((a, b) => a - b),
    [200, 401]
  );
  assert.ok(results.every((r) => !r.headers.has("set-cookie")));
  assert.equal(await auth.authenticate(owner), undefined);
  const login = { action: "login", name: look.name, password };
  assert.equal((await auth.start(fresh(), login)).status, 401);
  const next = profile(
    await auth.start(fresh(), { ...login, password: reset.password })
  );
  assert.equal(await auth.authenticate(next), id);
});

test("recovery attempts are bounded and failures do not identify an account", async () => {
  const auth = previewAccounts("test");
  const password = randomUUID();
  const look = { ...defaults(0), name: "Bramble" };
  const self = profile(
    await auth.start(fresh(), { action: "register", look, password })
  );
  const code = await issue(
    await auth.start(self, { action: "issueCode", password })
  );
  const reset = {
    action: "recover",
    name: look.name,
    password: randomUUID(),
    code,
  };
  assert.equal(
    (await auth.start(fresh(), { ...reset, code: "invalid" })).status,
    400
  );
  const unknown = await auth.start(fresh(), { ...reset, name: "Wren" });
  const wrong = {
    ...reset,
    code: `${code.startsWith("0") ? "1" : "0"}${code.slice(1)}`,
  };
  assert.equal(unknown.status, 401);
  const bad = await auth.start(fresh(), wrong);
  assert.equal(bad.status, 401);
  assert.ok((await bad.text()) === (await unknown.text()));
  for (let i = 0; i < 7; i += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: Measure the per-name budget apart from the parallel request cap.
    assert.equal((await auth.start(fresh(), wrong)).status, 401);
  }
  assert.equal((await auth.start(fresh(), reset)).status, 429);
  assert.ok(await auth.authenticate(self));
});

test("recovery retires the old connection, reconnect token and pending private home pass", async (t) => {
  const auth = previewAccounts("test");
  const server = createGameServer(undefined, auth);
  await server.listen(0, "127.0.0.1");
  t.after(() => server.gracefullyShutdown(false));
  const address = server.transport.server?.address();
  assert.ok(address && typeof address === "object");
  const profileClient = (headers: Headers) =>
    new Client(`http://127.0.0.1:${address.port}`, {
      headers: Object.fromEntries(headers),
    });
  const password = randomUUID();
  const look = { ...defaults(0), name: "Bramble" };
  const owner = profile(
    await auth.start(fresh(), { action: "register", look, password })
  );
  const other = profile(
    await auth.start(fresh(), {
      action: "guest",
      look: { ...look, name: "Wren" },
    })
  );
  const old = profileClient(owner);
  const a = await old.joinOrCreate<WorldState>(ROOM, {}, World);
  const b = await profileClient(other).joinOrCreate<WorldState>(
    ROOM,
    {},
    World
  );
  const token = a.reconnectionToken;
  const seats: SeatReservation[] = [];
  a.onMessage<SeatReservation>(TRANSFER, (reservation) =>
    seats.push(reservation)
  );
  for (const room of [a, b]) {
    room.reconnection.enabled = false;
    room.onMessage("*", () => undefined);
    room.send(READY, true);
  }
  await t.waitFor(() => assert.ok(b.state.players.has(a.sessionId)));
  const code = await issue(
    await auth.start(owner, { action: "issueCode", password })
  );
  assert.ok(!JSON.stringify(b.state).includes(code));
  a.send(HOME, { action: "create", visibility: "private" });
  const seat = await t.waitFor(() => {
    const [pass] = seats;
    assert.ok(pass);
    return pass;
  });
  const reset = {
    action: "recover",
    name: look.name,
    password: randomUUID(),
    code,
  };
  assert.equal((await auth.start(fresh(), reset)).status, 200);
  await t.waitFor(() => assert.equal(b.state.players.size, 1));
  await assert.rejects(old.joinOrCreate(ROOM, {}, World));
  const next = profile(
    await auth.start(fresh(), {
      action: "login",
      name: look.name,
      password: reset.password,
    })
  );
  const restored = profileClient(next);
  await assert.rejects(restored.consumeSeatReservation(seat, World));
  await assert.rejects(restored.reconnect(token, World));
  const joined = await restored.joinOrCreate<WorldState>(ROOM, {}, World);
  joined.onMessage("*", () => undefined);
  await t.waitFor(() =>
    assert.equal(b.state.players.get(joined.sessionId)?.name, look.name)
  );
  await joined.leave();
  await b.leave();
});

const { MOONFALL_TEST_DATABASE: url } = process.env;
test("PostgreSQL reset races the old writer, stale login and a second use on separate connections", {
  skip: !url,
}, async (t) => {
  if (!url) {
    return;
  }
  // Use an exclusively created disposable schema. Concurrent connections require committed fixtures.
  const schema = `recovery_${randomUUID().replaceAll("-", "")}`;
  const sql = postgres(url, {
    max: 5,
    onnotice: () => undefined,
    connect_timeout: 5,
    connection: { application_name: schema, statement_timeout: 10_000 },
  });
  let created = false;
  try {
    await sql.begin(async (tx) => {
      await tx`create schema ${tx(schema)}`;
      await initialize(tx, schema);
    });
    created = true;
    const store = await storage(sql, schema);
    const auth = guests(store, origin);
    const look = { ...defaults(0), name: "Bramble" };
    const password = randomUUID();
    const owner = profile(
      await auth.start(fresh(), { action: "register", look, password })
    );
    const id = await auth.authenticate(owner);
    assert.ok(id);
    const account = await store.claim(id);
    const home = await store.homes.create(account, look.name, "private");
    assert.ok(home);
    const peer = async (name: string) => {
      const token = randomUUID();
      await store.issue(token, { ...look, name }, null);
      const guest = await store.session(token);
      assert.ok(guest);
      return { id: guest.id, name };
    };
    const friend = await peer("Fern");
    const blocked = await peer("Oak");
    assert.ok(
      await store.homes.friends.change(
        { ...account, name: look.name },
        friend,
        true
      )
    );
    assert.ok(await store.homes.blocks.change(account, blocked, true));
    assert.ok(account.journal.chapter);
    const journal = {
      ...account.journal,
      elara: "active" as const,
      west: true,
      east: true,
      mira: "done" as const,
      chapter: {
        ...account.journal.chapter,
        lumi: "wait" as const,
        landmark: "tower" as const,
      },
    };
    assert.ok(
      await store.saveJournal(id, account.writer, account.journal, journal, 0)
    );
    assert.ok(await store.reward(id, account.writer, randomUUID()));
    const code = await issue(
      await auth.start(owner, { action: "issueCode", password })
    );
    const reset = {
      action: "recover",
      name: look.name,
      password: randomUUID(),
      code,
    };
    const rollback = new Error("Rollback simulated failure");
    await assert.rejects(
      sql.begin(async (tx) => {
        const fail = guests(await storage(tx, schema), origin);
        assert.equal((await fail.start(fresh(), reset)).status, 200);
        throw rollback;
      }),
      rollback
    );
    assert.equal(await auth.authenticate(owner), id);
    const login = { action: "login", name: look.name, password };
    const attempts: Promise<number | boolean>[] = [];
    await sql.begin(async (tx) => {
      const locked = guests(await storage(tx, schema), origin);
      assert.equal((await locked.start(fresh(), reset)).status, 200);
      attempts.push(
        store.checkpoint(id, account.writer, { x: 3000, y: 300 }),
        auth.start(fresh(), login).then((r) => r.status),
        auth
          .start(fresh(), { ...reset, password: randomUUID() })
          .then((r) => r.status)
      );
      await t.waitFor(
        async () => {
          const [row] =
            await sql`select count(*)::int as waiting from pg_stat_activity where application_name=${schema} and wait_event_type='Lock'`;
          assert.equal(row && Object.values(row)[0], 3);
        },
        { interval: 20, timeout: 5000 }
      );
    });
    assert.deepEqual(await Promise.all(attempts), [false, 401, 401]);
    assert.equal(await auth.authenticate(owner), undefined);
    assert.ok(!(await store.valid(id, account.writer)));
    const reopened = await storage(sql, schema);
    const after = guests(reopened, origin);
    const second = profile(
      await after.start(fresh(), { ...login, password: reset.password })
    );
    assert.equal(await after.authenticate(second), id);
    const character = await reopened.claim(id);
    assert.deepEqual(character.look, look);
    assert.deepEqual(character.journal, journal);
    assert.equal(character.inventory.crystal, 1);
    assert.equal((await reopened.homes.own(id))?.id, home.id);
    assert.deepEqual(reopened.homes.friends.list(id), [friend]);
    assert.deepEqual(reopened.homes.blocks.list(id), [blocked]);
    assert.equal((await after.start(fresh(), reset)).status, 401);
  } finally {
    try {
      if (created) {
        await sql`drop schema ${sql(schema)} cascade`;
      }
    } finally {
      await sql.end();
    }
  }
});
