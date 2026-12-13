import assert from "node:assert/strict";
import { test } from "node:test";
import { safe } from "../src/saves.ts";

test("restore only supported checkpoints with enough headroom", () => {
  const point = { x: 4104, y: 384 };
  const floor = (_column: number, row: number) => (row >= 24 ? "1" : "0");
  assert.ok(safe(point, floor));
  assert.equal(safe({ ...point, x: -1 }, floor), false);
  assert.equal(safe({ ...point, y: 383 }, floor), false);
  assert.equal(
    safe(point, () => "c"),
    false
  );
  assert.equal(
    safe(point, () => "5"),
    false
  );
});
