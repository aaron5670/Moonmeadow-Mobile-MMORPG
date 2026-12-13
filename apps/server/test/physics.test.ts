import assert from "node:assert/strict";
import { test } from "node:test";
import type { Direction } from "@rpg/protocol";
import {
  atGate,
  COLUMNS,
  destination,
  FLOOR,
  lots,
  nearby,
  Player,
  plotAt,
  ROWS,
  surfaceY,
  TILE,
  villagers,
  WORLD_WIDTH,
} from "@rpg/protocol";
import { defaults } from "../src/character.ts";
import type { Body } from "../src/physics.ts";
import { jump, advance as simulate } from "../src/physics.ts";
import { ride, skyline } from "../src/routes.ts";
import type { Terrain } from "../src/terrain.ts";
import { colliders, generate } from "../src/terrain.ts";

const terrain = colliders(generate("test").tiles);
function advance(body: Body, axis: Direction, dt: number) {
  simulate(body, axis, dt, terrain);
}

test("terrain is reproducible and every seed has a safe spawn and traversable steps", () => {
  const level = generate("test");
  assert.deepEqual(generate("test"), level);
  assert.notEqual(generate("other").tiles, level.tiles);
  for (let i = 0; i < 32; i += 1) {
    const { tiles, props } = generate(String(i));
    assert.equal(tiles.length, COLUMNS * ROWS);
    assert.equal(props.length, COLUMNS * ROWS);
    const grid = colliders(tiles);
    traverse(grid, -1);
    traverse(grid, 1);
  }
});

function traverse(grid: Terrain, direction: -1 | 1) {
  const body = spawn(WORLD_WIDTH / 2);
  simulate(body, 0, 33, grid);
  assert.equal(body.player.y, FLOOR);
  assert.ok(body.player.grounded);
  const goal = direction === 1 ? WORLD_WIDTH - 10 : 10;
  for (let tick = 0; tick < 3200 && body.player.x !== goal; tick += 1) {
    const { x } = body.player;
    const ahead = grid(
      Math.floor((x + direction * 3) / TILE),
      body.player.y / TILE
    );
    if (body.player.grounded && ahead === "c") {
      jump(body);
    }
    simulate(body, direction, 1000 / 30, grid);
    if (body.player.x === x) {
      jump(body);
    }
  }
  assert.equal(body.player.x, goal);
}

function spawn(x: number) {
  return {
    player: new Player({
      ...defaults(0),
      frame: 0,
      left: false,
      foxX: 0,
      foxY: 0,
      foxRest: false,
      happy: false,
      weapon: "",
      armor: "",
      strength: 0,
      vitality: 0,
      hp: 100,
      xp: 0,
      laureate: false,
      edge: 0,
      lining: 0,
      meal: "",
      fedUntil: 0,
      swing: 0,
      attackId: 0,
      dashFrom: 0,
      impactX: 0,
      impactY: 0,
      healWait: 0,
      x,
      y: FLOOR,
      grounded: true,
    }),
    vy: 0,
  };
}

test("a solid ledge blocks walking, supports landing and releases the player at the edge", () => {
  const edge = WORLD_WIDTH / 2 + 5 * TILE;
  const body = spawn(edge - 8);
  advance(body, 1, 100);
  assert.equal(body.player.x, edge - 6);
  jump(body);
  advance(body, 1, 100);
  const rising = body.vy;
  jump(body);
  assert.equal(body.vy, rising);
  for (let i = 0; i < 6; i += 1) {
    advance(body, 0, 100);
  }
  assert.equal(body.player.y, FLOOR - TILE);
  assert.ok(body.player.grounded);
  advance(body, -1, 100);
  assert.ok(!body.player.grounded);
  for (let i = 0; i < 3; i += 1) {
    advance(body, -1, 100);
  }
  assert.equal(body.player.y, FLOOR);
});
test("head collision stops ascent under a floating tile", () => {
  const body = spawn(WORLD_WIDTH / 2);
  const ceiling: Terrain = (x, y) =>
    y === FLOOR / TILE - 3 ? "5" : terrain(x, y);
  jump(body);
  for (let i = 0; i < 40 && body.vy < 0; i += 1) {
    simulate(body, 0, 10, ceiling);
  }
  assert.equal(body.player.y, FLOOR - 2 * TILE + 17);
  assert.equal(body.vy, 0);
  advance(body, 0, 100);
  assert.ok(body.player.y > FLOOR - 2 * TILE + 17);
});
test("world bounds and stalled ticks cannot teleport players", () => {
  const body = spawn(12);
  body.player.y = 8 * TILE;
  advance(body, -1, 5000);
  assert.equal(body.player.x, 10);
  advance(body, 1, 5000);
  assert.ok(body.player.x <= 17.21);
  body.player.x = WORLD_WIDTH - 10;
  advance(body, 1, 100);
  assert.equal(body.player.x, WORLD_WIDTH - 10);
});

test("shaft platforms allow descending, jumping back up and crossing a chunk boundary", () => {
  const x = 278 * TILE;
  const body = spawn(x + 3 * TILE);
  let row = 0;
  while (row < ROWS && terrain(278, row) !== "9") {
    row += 1;
  }
  assert.ok(row < ROWS);
  const top = row * TILE;
  body.player.y = top;
  for (let i = 1; i <= 10; i += 1) {
    const direction = i % 2 === 0 ? -1 : 1;
    for (let step = 0; step < 5; step += 1) {
      advance(body, i === 1 ? 0 : direction, 100);
    }
    for (let rest = 0; rest < 4; rest += 1) {
      advance(body, 0, 100);
    }
    assert.equal(body.player.y, top + 2 * TILE * i);
  }
  for (let i = 9; i >= 0; i -= 1) {
    jump(body);
    for (let step = 0; step < 6; step += 1) {
      advance(body, i % 2 === 0 ? -1 : 1, 100);
    }
    for (let rest = 0; rest < 4; rest += 1) {
      advance(body, 0, 100);
    }
    assert.equal(body.player.y, top + 2 * TILE * i);
  }
});

test("every map route lands on solid ground on old and new world seeds", () => {
  for (const seed of ["maanweide-1", "first-meadow", "other", "test"]) {
    const grid = colliders(generate(seed).tiles);
    const heights = skyline(grid);
    const body = { ...spawn(4104), axis: 1 };
    const { player } = body;
    for (let plot = 1; plot <= lots.length; plot += 1) {
      assert.equal(ride(body, plot, heights), "");
      assert.equal(body.axis, 0);
      assert.equal(plotAt(player.x), plot);
      assert.equal(player.x, destination(plot));
      simulate(body, 0, 100, grid);
      assert.ok(player.grounded);
      assert.equal(player.y, surfaceY(heights, player.x));
    }
    for (const id of villagers) {
      assert.equal(ride(body, id, heights), "");
      simulate(body, 0, 100, grid);
      assert.ok(nearby(player, id));
    }
    assert.equal(ride(body, "hollow", heights), "");
    simulate(body, 0, 100, grid);
    assert.ok(atGate(player));
    assert.equal(ride(body, "meadow", heights), "");
    assert.equal(player.x, 4104);
    assert.equal(player.y, FLOOR);
    assert.equal(atGate(player), false);
    assert.equal(
      villagers.some((id) => nearby(player, id)),
      false
    );
  }
});
test("map travel rejects forged coordinates, bad plot ids and dungeon escapes", () => {
  const body = { ...spawn(4104), axis: 0 };
  const heights = skyline(terrain);
  for (const invalid of [
    { x: 3432, y: 384 },
    "forge",
    0,
    lots.length + 1,
    1.2,
  ]) {
    assert.ok(ride(body, invalid, heights));
  }
  assert.equal(body.player.x, 4104);
  jump(body);
  assert.ok(ride(body, "bram", heights));
  body.player.grounded = true;
  body.player.y = 2016;
  assert.ok(ride(body, 1, heights));
  assert.equal(body.player.y, 2016);
});
