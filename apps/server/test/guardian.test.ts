import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { hill, Player, World } from "@rpg/protocol";
import { previewChronicle } from "../src/chronicle.ts";
import { Guardian } from "../src/guardian.ts";

function group(cast: ReturnType<typeof visitor>[]) {
  return new Map(cast.map((actor, i) => [String(i), actor]));
}
function visitor(x: number = hill.center) {
  return {
    connected: true,
    account: { id: randomUUID(), writer: randomUUID() },
    player: Object.assign(new Player(), {
      x,
      y: hill.ground,
      hp: 100,
      grounded: true,
      swing: 0,
    }),
  };
}
function battle(chronicle = previewChronicle()) {
  const state = new World();
  const event = new Guardian(state, chronicle);
  const a = visitor(),
    b = visitor();
  assert.equal(event.ring(visitor(hill.gate).player, 0), false);
  assert.equal(event.ring(a.player, 0), true);
  const { id } = event;
  assert.equal(event.ring(b.player, 1), false);
  assert.equal(event.id, id);
  assert.equal(state.hillPhase, "gathering");
  const cast = [a, b];
  event.step(4000, group(cast), () => assert.fail());
  assert.equal(state.hillPhase, "falling");
  event.step(6000, group(cast), () => assert.fail());
  assert.equal(state.hillPhase, "battle");
  assert.equal(state.hillHp, 20);
  return { event, state, a, b, cast, id };
}
test("a single wave checks every eligible player once in either order", () => {
  for (const reverse of [true, false]) {
    const { event, state, a, b, cast } = battle();
    const jumper = visitor(),
      far = visitor(hill.gate),
      gone = visitor();
    jumper.player.grounded = false;
    gone.connected = false;
    cast.push(jumper, far, gone);
    if (reverse) {
      cast.reverse();
    }
    const damage = (hero: InstanceType<typeof Player>) => {
      hero.hp -= 28;
    };
    event.step(9600, group(cast), damage);
    assert.equal(state.hillWave, "jump");
    event.step(10_000, group(cast), damage);
    jumper.player.grounded = true;
    event.step(10_001, group(cast), damage);
    assert.equal(state.hillHp, 20);
    assert.deepEqual(
      [a, b, jumper, far, gone].map((v) => v.player.hp),
      [72, 72, 100, 100, 100]
    );
  }
});
test("shared hits finish once, timeout, empty hill and defeat permit retry", async () => {
  const { event, state, a, b, cast, id } = battle();
  event.hit(a.player, 50, 6010);
  assert.equal(state.hillHp, 20);
  for (const actor of [a, b]) {
    actor.player.x = hill.guardian - 24;
    actor.player.swing = 1;
    event.hit(actor.player, 10, 6100);
  }
  await event.pending;
  assert.equal(state.hillPhase, "afterglow");
  assert.equal(state.hillHp, 0);
  assert.equal(event.ring(visitor().player, 7000), false);
  event.step(20_000, group(cast), () => assert.fail());
  assert.equal(event.ring(visitor().player, 20_001), true);
  assert.notEqual(event.id, id);
  event.step(26_001, group([a]), () => assert.fail());
  assert.equal(state.hillHp, 14);
  event.step(146_001, group([a]), () => assert.fail());
  assert.equal(state.hillPhase, "retreat");
  event.step(157_000, group([a]), () => assert.fail());
  assert.equal(event.ring(visitor().player, 157_001), true);
  a.player.hp = 0;
  event.step(163_001, group([a]), () => assert.fail());
  assert.equal(state.hillPhase, "retreat");
  event.step(164_000, group([]), () => assert.fail());
  assert.equal(state.hillPhase, "quiet");
});

test("one beacon protects the marked strip and a disconnected helper earns credit", async () => {
  const { event, state, a, b, cast, id } = battle();
  const observer = visitor(hill.gate);
  cast.push(observer);
  a.player.x = hill.beacon;
  assert.equal(event.light(observer.player), false);
  assert.equal(event.light(a.player), true);
  assert.equal(event.light(a.player), false);
  b.player.x = hill.shelter;
  event.step(10_000, group(cast), () =>
    assert.fail("shelter blocked the wave")
  );
  assert.equal(state.hillLit, false);
  a.connected = false;
  b.player.x = hill.guardian - 24;
  b.player.swing = 1;
  event.hit(b.player, 10, 10_100);
  event.hit(b.player, 10, 10_700);
  assert.equal(event.phase, "saving");
  await event.pending;
  assert.equal(event.phase, "afterglow");
  assert.equal((await event.chronicle.book(a.account.id)).pending, id);
  assert.equal((await event.chronicle.book(b.account.id)).pending, id);
  assert.equal((await event.chronicle.book(observer.account.id)).pending, null);
  await event.chronicle.claim(a.account, id);
  await event.chronicle.claim(a.account, id);
  assert.equal((await event.chronicle.book(a.account.id)).seals, 1);
});

test("an uncertain finish stays pending across failure and lost acknowledgement", async () => {
  const chronicle = previewChronicle();
  const finish = chronicle.finish.bind(chronicle);
  let attempts = 0;
  chronicle.finish = async (...args) => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error("offline");
    }
    await finish(...args);
    if (attempts === 2) {
      throw new Error("reply lost");
    }
  };
  const { event, b, id } = battle(chronicle);
  b.player.x = hill.guardian - 24;
  b.player.swing = 1;
  event.hit(b.player, 20, 6100);
  await event.pending;
  assert.equal(chronicle.latest, 0);
  assert.equal(event.phase, "saving");
  event.step(8100, group([]), () => assert.fail());
  await event.pending;
  assert.equal(event.phase, "saving");
  assert.equal((await chronicle.book(b.account.id)).pending, id);
  event.step(10_100, group([]), () => assert.fail());
  await event.pending;
  assert.equal(event.phase, "afterglow");
  assert.equal(attempts, 3);
  assert.ok(await chronicle.claim(b.account, id));
  assert.deepEqual(await chronicle.book(b.account.id), {
    pending: null,
    seals: 1,
    last: chronicle.latest,
  });
});
