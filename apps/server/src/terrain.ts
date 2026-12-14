import { COLUMNS, FLOOR, hill, ROWS, TILE } from "@rpg/protocol";

const { WORLD_SEED = "maanweide-1" } = process.env;
export const worldSeed = WORLD_SEED;
const center = COLUMNS / 2;
const surface = FLOOR / TILE;
const entrances = [52, 168, 278, 382, 460];

function generator(seed: string) {
  let state = 17;
  for (const char of seed) {
    state = (state * 31 + char.charCodeAt(0)) % 2_147_483_647;
  }
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

function elevations(random: () => number) {
  const heights = new Array<number>(COLUMNS).fill(surface);
  for (const side of [-1, 1]) {
    let height = surface;
    let next = 5;
    for (let d = 5; d <= center; d += 1) {
      const x = center + side * d;
      if (x >= COLUMNS) {
        break;
      }
      if (
        d >= next &&
        !entrances.some((start) => x >= start - 5 && x <= start + 9)
      ) {
        height = Math.min(
          30,
          Math.max(16, height + (d === 5 || random() < 0.5 ? -1 : 1))
        );
        next = d + 4 + Math.floor(random() * 6);
      }
      heights[x] = height;
    }
  }

  return heights;
}

function rock(depth: number, random: () => number) {
  if (depth < 0) {
    return "0";
  }
  if (depth === 0) {
    return random() < 0.5 ? "1" : "2";
  }
  if (depth < 4) {
    return random() < 0.5 ? "3" : "4";
  }
  return random() < 0.5 ? "5" : "6";
}

function tunnels(tiles: string[], random: () => number) {
  for (let layer = 40; layer < ROWS - 4; layer += 15) {
    let floor = layer;
    for (let x = 2; x < COLUMNS - 2; x += 1) {
      if (x % 6 === 0) {
        floor = Math.min(
          layer + 3,
          Math.max(layer - 3, floor + Math.floor(random() * 3) - 1)
        );
      }
      const height = 4 + Math.round(1.6 + 1.6 * Math.sin(x * 0.12 + layer));
      for (let y = Math.max(32, floor - height); y < floor; y += 1) {
        tiles[y * COLUMNS + x] = "c";
      }
    }
  }
}

function shafts(tiles: string[], heights: number[]) {
  for (const x of entrances) {
    const top = heights[x] ?? surface;
    for (let y = top; y < ROWS - 2; y += 1) {
      const offset = y * COLUMNS + x;
      tiles.fill("c", offset, offset + 4);
      // Alternating ledges can be jumped through from below.
      if ((y - top) % 2 === 0) {
        const start = offset + ((y - top) % 4);
        tiles.fill("9", start, start + 2);
      }
    }
  }
}

function veins(tiles: string[], random: () => number) {
  for (let n = 0; n < 440; n += 1) {
    let x = Math.floor(random() * (COLUMNS - 8)) + 4;
    let y = 35 + Math.floor(random() * (ROWS - 40));
    for (let step = 0; step < 5; step += 1) {
      tiles[y * COLUMNS + x] = "7";
      x += random() < 0.5 ? 1 : -1;
      y += random() < 0.5 ? 1 : -1;
    }
  }
}

function flora(x: number, random: () => number) {
  const d = Math.abs(x - center);
  if (d === 3) {
    return "L";
  }
  if (d === 5) {
    return "T";
  }
  if (entrances.some((start) => x >= start && x < start + 4)) {
    return ".";
  }
  if (entrances.includes(x + 1)) {
    return "R";
  }
  if (d < 6) {
    return x % 2 === 0 ? "B" : "F";
  }
  const forest = d > 30 && Math.sin(x * 0.037) > -0.55;
  if (x % 3 === 0 && random() < (forest ? 0.93 : 0.28)) {
    return forest ? "P" : "T";
  }
  if (random() < 0.25) {
    return "M";
  }
  return random() < 0.45 ? "B" : "F";
}

// This isolated plateau uses the existing chunk and movement contract.
export function hillTerrain() {
  const tiles = Array.from({ length: ROWS * COLUMNS }, (_, i) => {
    const x = (i % COLUMNS) * TILE;
    const floor =
      Math.abs(x - hill.center) > 16 * TILE ? hill.ground - 96 : hill.ground;
    const depth = Math.floor(i / COLUMNS) - floor / TILE;
    return rock(depth, () => (i % 3 ? 0 : 1));
  }).join("");
  return { tiles, props: ".".repeat(tiles.length) };
}
export function generate(seed: string) {
  const random = generator(seed);
  const heights = elevations(random);
  const tiles: string[] = Array.from({ length: ROWS * COLUMNS }, (_, i) =>
    rock(Math.floor(i / COLUMNS) - (heights[i % COLUMNS] ?? surface), random)
  );
  veins(tiles, random);
  tunnels(tiles, random);
  shafts(tiles, heights);
  const props = new Array<string>(tiles.length).fill(".");
  for (const [x, height] of heights.entries()) {
    props[height * COLUMNS + x] = flora(x, random);
  }
  for (const [i, id] of tiles.entries()) {
    if (id === "c" && tiles[i + COLUMNS] === "5" && random() < 0.34) {
      props[i] = "G";
    }
  }
  return { tiles: tiles.join(""), props: props.join("") };
}

// Only examine tiles touching the swept body during one substep.
export function colliders(tiles: string) {
  return (x: number, y: number) => tiles[y * COLUMNS + x];
}
export type Terrain = ReturnType<typeof colliders>;
