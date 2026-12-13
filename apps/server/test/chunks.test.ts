import assert from "node:assert/strict";
import { test } from "node:test";
import { CHUNK, COLUMNS, ROWS, SPAN } from "@rpg/protocol";
import { Regions } from "../src/chunks.ts";
import { Subscription } from "../src/subscription.ts";
import { generate } from "../src/terrain.ts";

test("streamed rows match server terrain at every seam and world edge", () => {
  const level = generate("seams");
  const regions = new Regions(level);
  const seen = new Set<string>();
  const sub = new Subscription();
  for (let y = 0; y < ROWS / CHUNK; y += 1) {
    for (let x = 0; x < COLUMNS / CHUNK; x += 1) {
      const patch = sub.update(regions, { x: x * SPAN, y: y * SPAN });
      assert.ok(patch);
      assert.ok(patch.keep.length <= 9);
      assert.equal(
        sub.update(regions, { x: x * SPAN + 1, y: y * SPAN + 1 }),
        undefined
      );
      for (const chunk of patch.added) {
        seen.add(`${chunk.x},${chunk.y}`);
        for (let i = 0; i < CHUNK; i += 1) {
          const start = (chunk.y * CHUNK + i) * COLUMNS + chunk.x * CHUNK;
          for (const field of ["tiles", "props"] as const) {
            assert.equal(
              chunk[field].slice(i * CHUNK, (i + 1) * CHUNK),
              level[field].slice(start, start + CHUNK)
            );
          }
        }
      }
    }
  }
  assert.equal(seen.size, (COLUMNS * ROWS) / (CHUNK * CHUNK));
});
