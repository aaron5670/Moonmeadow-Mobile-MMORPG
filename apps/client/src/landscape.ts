import type { Chunk, Material, WindowUpdate } from "@rpg/protocol";
import {
  CHUNK,
  COLUMNS,
  inGatheringRange,
  lampOn,
  MATERIALS,
  materialAt,
  PRODUCTS,
  SPAN,
  TILE,
  WORLD_WIDTH,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { glow, paint, pixel } from "./scenery";

function details(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number
) {
  if (id === "F" || id === "M") {
    for (let i = 0; i < 16; i += 2) {
      const h = 1 + ((x + i * 3) % 5);
      pixel(ctx, i % 3 ? "#469472" : "#8fd982", x + i, y - h, 1, h);
    }
    if (id === "M") {
      pixel(ctx, "#ffe3bd", x + 5, y - 6, 2, 6);
      pixel(ctx, "#c24761", x + 2, y - 7, 8, 3);
      pixel(ctx, "#ff825b", x + 4, y - 8, 5, 2);
      pixel(ctx, "#ffdfb4", x + 5, y - 7, 2);
    } else {
      pixel(ctx, "#499e6a", x + 10, y - 6, 1, 6);
      pixel(ctx, x % 3 ? "#ee7991" : "#ab9bff", x + 9, y - 7, 3, 3);
      pixel(ctx, "#ffea97", x + 10, y - 6);
    }
  }
  foliage(ctx, id, x, y);
}

function foliage(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number
) {
  if (id === "B") {
    for (let i = 0; i < 14; i += 1) {
      const height = 2 + ((x + i * 7) % 4) + Math.floor(Math.sin(i / 4) * 4);
      pixel(ctx, "#164454", x + i, y - height, 2, height);
      pixel(ctx, "#277368", x + i, y - height, 2, 3);
      pixel(ctx, "#63bc83", x + i, y - height, 1);
    }
    pixel(ctx, "#ff8b89", x + 5, y - 5, 2, 2);
    pixel(ctx, "#ffbc91", x + 10, y - 4, 2, 2);
  }
  if (id === "G") {
    glow(ctx, x + 8, y + 10, 15, "#5bf8d9");
    for (let i = 0; i < 3; i += 1) {
      const h = i === 1 ? 13 : 8;
      pixel(ctx, "#35a4ac", x + 3 + i * 4, y + 16 - h, 4, h);
      pixel(ctx, "#89ffe3", x + 3 + i * 4, y + 16 - h, 2, h - 2);
      pixel(ctx, "#e1fff1", x + 4 + i * 4, y + 15 - h, 2);
    }
  }
}

function shade(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number
) {
  if (id === "1" || id === "2") {
    if (x % 3 === 0) {
      for (let n = 0; n < 12; n += 1) {
        const offset = x + 6 + Math.floor(Math.sin(n * 0.52) * 2);
        pixel(ctx, "#34213d", offset, y + 5 + n, 2);
        pixel(ctx, "#a15850", offset, y + 5 + n);
      }
    }
    return;
  }
  if (id === "7") {
    return;
  }
  const color = id === "3" || id === "4" ? "#21163040" : "#100f3059";
  pixel(ctx, color, x, y, TILE, TILE);
  if ((x + y * 5) % 7 === 0) {
    pixel(ctx, "#24193477", x + 2, y + 5, 10, 5);
    pixel(ctx, "#24193477", x + 5, y + 3, 6, 9);
    pixel(ctx, "#bf9eb833", x + 4, y + 4, 4);
  }
}

function cavern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ledge: boolean
) {
  pixel(ctx, "#14152c", x, y, TILE, TILE);
  const k = (x * 5 + y * 3) % 11;
  pixel(ctx, "#1b1b38", x, y + (k % 4), 9, 10);
  pixel(ctx, "#191932", x + 7, y + 6, 9, 10);
  pixel(ctx, "#22203c", x + 1, y + (k % 4), 5, 1);
  if (k === 3) {
    pixel(ctx, "#77b6c1", x + 9, y + 8);
  }
  if (ledge) {
    pixel(ctx, "#604252", x, y, TILE, 5);
    pixel(ctx, "#f1ae72", x, y, TILE, 2);
    pixel(ctx, "#ab6a56", x + 3, y + 5, 3, 3);
    pixel(ctx, "#3d3046", x + 4, y + 2, 1, 2);
  }
}
// Keep the orchard edges wooded and the lanterns and shop doors readable.
function foliageScale(col: number) {
  if (col < 154) {
    return 1;
  }
  if (col < 248 || (col >= 271 && col <= 275)) {
    return 0.18;
  }
  return col <= 261 ? 0.65 : 1;
}
function lampTexture(prop: string, x: number, lights: number) {
  const bit = x < WORLD_WIDTH / 2 ? 1 : 2;
  return prop === "L" && !lampOn(lights, bit) ? "off" : prop;
}

function drawTiles(
  ctx: CanvasRenderingContext2D,
  chunk: Chunk,
  strip: HTMLImageElement
) {
  for (let i = 0; i < chunk.tiles.length; i += 1) {
    const tile = chunk.tiles.charAt(i);
    if (tile === "0") {
      continue;
    }
    const x = (i % CHUNK) * TILE;
    const y = Math.floor(i / CHUNK) * TILE;
    if (tile === "c" || tile === "9") {
      cavern(ctx, x, y, tile === "9");
    } else {
      ctx.drawImage(
        strip,
        (Number(tile) - 1) * TILE,
        0,
        TILE,
        TILE,
        x,
        y,
        TILE,
        TILE
      );
      shade(ctx, tile, x, y);
    }
  }
}
type AddLight = (image: Phaser.GameObjects.Image, kind: string) => void;
function draw(
  addLight: AddLight,
  scene: Phaser.Scene,
  chunk: Chunk,
  lights: number,
  harvested: ReadonlyMap<string, string>,
  buildings: ReadonlyMap<string, string>
) {
  const key = `chunk-${chunk.x},${chunk.y}`;
  const left = chunk.x * SPAN;
  const top = chunk.y * SPAN;
  const items: Phaser.GameObjects.Image[] = [];
  const strip = scene.textures.get("terrain").getSourceImage();
  if (!(strip instanceof HTMLImageElement)) {
    throw new Error("Missing terrain strip");
  }
  paint(scene, key, SPAN, SPAN, (ctx) => {
    drawTiles(ctx, chunk, strip);
    const frames: readonly string[] = PRODUCTS;
    function drawBuilding(node: number, x: number, y: number) {
      const building = buildings.get(String(node));
      if (building) {
        const frame = frames.indexOf(building);
        const image = scene.add
          .image(left + x + 8, top + y, "workshop", frame)
          .setOrigin(0.5, 1)
          .setDepth(-0.2);
        items.push(image);
        if (building !== "banner") {
          addLight(image, building);
        }
      }
    }
    function drawProp(i: number) {
      const prop = chunk.props.charAt(i);

      const x = (i % CHUNK) * TILE;
      const y = Math.floor(i / CHUNK) * TILE;
      const column = left / TILE + (i % CHUNK);
      const node = (top / TILE + Math.floor(i / CHUNK)) * COLUMNS + column;
      drawBuilding(node, x, y);
      const material = materialAt(prop, column);
      const drop = harvested.get(String(node));
      if (prop === "." || drop === "") {
        return;
      }
      if (drop && material) {
        const foot = y + Number(prop === "G") * TILE;
        glow(ctx, x + 8, foot + 3, 14, "#ffda88");
        items.push(
          scene.add
            .image(
              left + x + 8,
              top + foot + 11,
              "materials",
              MATERIALS.indexOf(material)
            )
            .setOrigin(0.5, 1)
            .setDepth(2.5)
        );
        return;
      }
      if (material === "stone") {
        items.push(
          scene.add
            .image(
              left + x + 8,
              top + y + 3,
              "materials",
              MATERIALS.indexOf(material)
            )
            .setOrigin(0.5, 1)
            .setDepth(-0.5)
        );
        return;
      }
      drawScenery(prop, x, y);
    }
    function drawScenery(prop: string, x: number, y: number) {
      if ("TPLR".includes(prop)) {
        const keyName = lampTexture(prop, left + x, lights);
        const image = scene.add
          .image(left + x + 8, top + y, keyName)
          .setOrigin(0.5, 1)
          .setDepth(-3);
        if (prop === "P" || prop === "T") {
          image.setScale(foliageScale((left + x) / TILE));
        }
        items.push(image);
        if (keyName === "L") {
          addLight(image, keyName);
        }
      } else {
        details(ctx, prop, x, y);
      }
    }
    for (let i = 0; i < chunk.props.length; i += 1) {
      drawProp(i);
    }
  });
  items.push(scene.add.image(left, top, key).setOrigin(0).setDepth(-1));
  return () => {
    for (const item of items) {
      item.destroy();
    }
    scene.textures.remove(key);
  };
}

export class Landscape {
  private lights = 3;
  private lastX = Number.NaN;
  private lastY = 0;
  private lastWidth = 0;
  private lastHeight = 0;
  private readonly buildings = new Map<string, string>();
  private readonly harvested = new Map<string, string>();
  private readonly chunks = new Map<string, Chunk>();
  private readonly active = new Map<string, () => void>();
  private readonly scene: Phaser.Scene;
  private readonly addLight: AddLight;
  constructor(scene: Phaser.Scene, addLight: AddLight) {
    this.addLight = addLight;
    this.scene = scene;
    scene.events.once("shutdown", () => this.clear());
  }
  clear() {
    this.lastX = Number.NaN;
    for (const release of this.active.values()) {
      release();
    }
    this.active.clear();
    this.chunks.clear();
    this.harvested.clear();
    this.buildings.clear();
  }
  setChanges(
    harvested: ReadonlyMap<string, string>,
    buildings: ReadonlyMap<string, string>
  ) {
    this.syncTiles(this.buildings, buildings);
    return this.syncTiles(this.harvested, harvested);
  }
  private syncTiles(
    local: Map<string, string>,
    harvested: ReadonlyMap<string, string>
  ) {
    let changed = false;
    for (const key of local.keys()) {
      if (!harvested.has(key)) {
        local.delete(key);
        changed = true;
        this.invalidateNode(Number(key));
      }
    }
    harvested.forEach((value, key) => {
      if (local.get(key) !== value) {
        local.set(key, value);
        changed = true;
        this.invalidateNode(Number(key));
      }
    });
    return changed;
  }
  private invalidateNode(node: number) {
    this.lastX = Number.NaN;
    const key = `${Math.floor((node % COLUMNS) / CHUNK)},${Math.floor(node / (COLUMNS * CHUNK))}`;
    this.active.get(key)?.();
    this.active.delete(key);
  }
  ready(x: number, y: number) {
    return this.chunks.has(`${Math.floor(x / SPAN)},${Math.floor(y / SPAN)}`);
  }
  readonly tile = (column: number, row: number) => {
    const chunk = this.chunks.get(
      `${Math.floor(column / CHUNK)},${Math.floor(row / CHUNK)}`
    );
    // Never predict into a region that has not arrived yet.
    return chunk?.tiles[(row % CHUNK) * CHUNK + (column % CHUNK)] ?? "1";
  };
  target(player: { x: number; y: number; grounded: boolean }) {
    if (!player.grounded) {
      return;
    }
    const row = Math.floor(player.y / TILE);
    const column = Math.floor(player.x / TILE);
    let nearest = TILE * 1.5 + 1;
    let node = -1;
    let material: Material | undefined;
    let drop: string | null = null;
    for (
      let x = Math.max(0, column - 2);
      x <= Math.min(COLUMNS - 1, column + 2);
      x += 1
    ) {
      for (let y = row - 1; y <= row; y += 1) {
        const prop = this.chunks
          .get(`${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`)
          ?.props.charAt((y % CHUNK) * CHUNK + (x % CHUNK));
        const item = materialAt(prop ?? ".", x);
        const id = y * COLUMNS + x;
        const token = this.harvested.get(String(id));
        if (
          item &&
          token !== "" &&
          inGatheringRange(
            player,
            (x + 0.5) * TILE,
            (y + Number(prop === "G")) * TILE
          )
        ) {
          // Prefer loose drops over intact resources within reach.
          const distance =
            Math.abs(player.x - (x + 0.5) * TILE) - (token ? TILE * 2 : 0);
          if (distance < nearest) {
            nearest = distance;
            node = id;
            material = item;
            drop = token ?? null;
          }
        }
      }
    }
    return material && { node, drop, material };
  }
  setLights(lights: number) {
    if (this.lights === lights) {
      return;
    }
    this.lastX = Number.NaN;
    this.lights = lights;
    for (const [key, chunk] of this.chunks) {
      if (chunk.props.includes("L")) {
        this.active.get(key)?.();
        this.active.delete(key);
      }
    }
  }
  apply(update: WindowUpdate) {
    this.lastX = Number.NaN;
    for (const key of this.chunks.keys()) {
      if (!update.keep.includes(key)) {
        this.active.get(key)?.();
        this.active.delete(key);
        this.chunks.delete(key);
      }
    }
    for (const chunk of update.added) {
      this.chunks.set(`${chunk.x},${chunk.y}`, chunk);
    }
  }

  // Keep the server's prefetch ring as compact data. Rasterize only near
  // the viewport, including the crowns of trees rooted below the view.
  show(x: number, y: number, width: number, height: number) {
    // The prefetch margins below allow one tile of camera travel between scans.
    if (
      Math.abs(x - this.lastX) < TILE &&
      Math.abs(y - this.lastY) < TILE &&
      width === this.lastWidth &&
      height === this.lastHeight
    ) {
      return;
    }
    this.lastX = x;
    this.lastY = y;
    this.lastWidth = width;
    this.lastHeight = height;
    for (const [key, chunk] of this.chunks) {
      const dx = Math.abs(x - (chunk.x + 0.5) * SPAN) - (SPAN + width) / 2;
      const dy = Math.abs(y - (chunk.y + 0.5) * SPAN) - (SPAN + height) / 2;
      const release = this.active.get(key);
      if (!release && dx < 80 && dy < 144) {
        this.active.set(
          key,
          draw(
            this.addLight,
            this.scene,
            chunk,
            this.lights,
            this.harvested,
            this.buildings
          )
        );
      } else if (release && (dx > 120 || dy > 176)) {
        release();
        this.active.delete(key);
      }
    }
  }
}
