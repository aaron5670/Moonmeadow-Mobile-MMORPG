import { SPAN } from "@rpg/protocol";
import type { Regions } from "./chunks.ts";
export class Subscription {
  private x = -1;
  private y = -1;
  private keep: string[] = [];
  update(regions: Regions, position: { x: number; y: number }) {
    const x = Math.floor(position.x / SPAN);
    const y = Math.floor(position.y / SPAN);
    if (x === this.x && y === this.y) {
      return;
    }
    this.x = x;
    this.y = y;
    const update = regions.window(x, y, this.keep);
    this.keep = update.keep;
    return update;
  }
}
