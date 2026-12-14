import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEPTH,
  HOME_X,
  HOME_Y,
  ROOM_Y,
  roomCenter,
  signalIntent,
  signalNearby,
} from "@rpg/protocol";
import { SignalRate } from "../src/signals.ts";

test("signals stay in the same space, reject free text and limit each account across trips", () => {
  assert.equal(signalIntent.safeParse("Help here").success, false);
  assert.equal(
    signalIntent.safeParse({ kind: "help", from: "stranger" }).success,
    false
  );
  const x = 3400;
  const here = { x, y: 384 };
  assert.ok(signalNearby("meadow", here, { x: x + 160, y: 384 }));
  assert.ok(!signalNearby("meadow", here, { x: x + 160, y: 385 }));
  assert.ok(
    !signalNearby("meadow", { x: 3100, y: DEPTH }, { x: 3100, y: DEPTH - 120 })
  );
  assert.ok(
    !signalNearby(
      "home",
      { x: HOME_X, y: HOME_Y },
      { x: roomCenter(1), y: ROOM_Y }
    )
  );
  assert.ok(
    !signalNearby(
      "home",
      { x: roomCenter(1), y: ROOM_Y },
      { x: roomCenter(2), y: ROOM_Y }
    )
  );
  assert.ok(
    !signalNearby("home", { x: 351, y: ROOM_Y }, { x: 352, y: ROOM_Y })
  );
  const rate = new SignalRate();
  assert.ok(rate.accept("first", 0));
  assert.ok(rate.accept("second", 10));
  assert.ok(!rate.accept("first", 2999));
  assert.ok(rate.accept("first", 3000));
});
