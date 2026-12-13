import type { Chunk, WindowUpdate } from "@rpg/protocol";
import { CHUNK, COLUMNS, ROWS } from "@rpg/protocol";
import type { generate } from "./terrain.ts";

function slice(data: string, x: number, y: number) {
  let result = "";
  for (let row = 0; row < CHUNK; row += 1) {
    const start = (y * CHUNK + row) * COLUMNS + x * CHUNK;
    result += data.slice(start, start + CHUNK);
  }
  return result;
}

export class Regions {
  private readonly cache = new Map<string, Chunk>();
  private readonly level: ReturnType<typeof generate>;
  constructor(level: ReturnType<typeof generate>) {
    this.level = level;
  }
  window(x: number, y: number, previous: string[]): WindowUpdate {
    const keep: string[] = [];
    const added: Chunk[] = [];
    for (
      let cy = Math.max(0, y - 1);
      cy <= Math.min(ROWS / CHUNK - 1, y + 1);
      cy += 1
    ) {
      for (
        let cx = Math.max(0, x - 1);
        cx <= Math.min(COLUMNS / CHUNK - 1, x + 1);
        cx += 1
      ) {
        const key = `${cx},${cy}`;
        keep.push(key);
        if (previous.includes(key)) {
          continue;
        }
        let chunk = this.cache.get(key);
        if (!chunk) {
          chunk = {
            x: cx,
            y: cy,
            tiles: slice(this.level.tiles, cx, cy),
            props: slice(this.level.props, cx, cy),
          };
          this.cache.set(key, chunk);
        }
        added.push(chunk);
      }
    }
    return { keep, added };
  }
}
