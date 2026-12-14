import {
  COLUMNS,
  DEPTH,
  destination,
  inCrossing,
  inForest,
  ROWS,
  routeIntent,
  surfaceY,
} from "@rpg/protocol";
import type { Body } from "./physics.ts";
import type { Terrain } from "./terrain.ts";

// One printable character per column, derived from the saved terrain, including old seeds.
export function skyline(terrain: Terrain) {
  let heights = "";
  for (let col = 0; col < COLUMNS; col += 1) {
    let row = 0;
    while (row < ROWS && terrain(col, row) === "0") {
      row += 1;
    }
    heights += String.fromCharCode(32 + row);
  }
  return heights;
}
export function ride(
  body: Body & { axis: number },
  raw: unknown,
  heights: string,
  shortcut = false
) {
  const hero = body.player;
  const route = routeIntent.safeParse(raw);
  if (
    !(route.success && hero.grounded && hero.hp) ||
    hero.swing ||
    (!(inForest(hero) || inCrossing(hero)) &&
      (hero.y !== surfaceY(heights, hero.x) || hero.y > 480))
  ) {
    return "Stand on the surface to travel.";
  }
  if (route.data === "moonstone" && !shortcut) {
    return "Discover the waterfall Echo first.";
  }
  const trail =
    route.data === "crossing" ||
    route.data === "forest" ||
    route.data === "moonstone";
  hero.x = destination(route.data);
  hero.y = trail ? DEPTH : surfaceY(heights, hero.x);
  // Face the shopkeeper so the fox arrives behind the player, clear of the door.
  hero.left = !trail && route.data !== "hollow" && route.data !== "meadow";
  hero.foxX = hero.x + (hero.left ? 22 : -18);
  hero.foxY = hero.y;
  body.axis = 0;
  body.vy = 0;
  return "";
}
