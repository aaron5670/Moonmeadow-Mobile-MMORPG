import type { Garden, Layout } from "@rpg/protocol";
import {
  animals,
  furnishings,
  HOME_X,
  HOME_Y,
  layout,
  positions,
  ROOM_Y,
  roomCenter,
} from "@rpg/protocol";
import Phaser from "phaser";
import { flash } from "./combat";

export const wallKeys = ["cedar", "lagoon", "mulberry"];
export const floorKeys = ["planks", "slate", "rosewood"];
const tap = Phaser.Input.Events.GAMEOBJECT_POINTER_UP;
export function loadCottage(scene: Phaser.Scene) {
  for (const key of [
    ...wallKeys,
    ...floorKeys,
    ...furnishings,
    ...animals,
    "coffer",
  ]) {
    scene.load.image(key, `/assets/${key}.png`);
  }
}
function parseLayout(text: string) {
  try {
    return layout.parse(JSON.parse(text));
  } catch {
    return [];
  }
}
function interior(
  scene: Phaser.Scene,
  room: number,
  decor: Layout[number],
  open: (chest: boolean) => void
) {
  const center = roomCenter(room);
  const layer = scene.add.layer().setDepth(0.55);
  const image = (x: number, y: number, key: string) => {
    const item = scene.add.image(center + x, ROOM_Y + y, key).setOrigin(0.5, 1);
    layer.add(item);
    return item;
  };
  layer.add(scene.add.rectangle(center, ROOM_Y - 24, 500, 450, 0x12_12_29));
  image(0, 0, wallKeys[decor.wall] ?? "cedar");
  image(0, 23, floorKeys[decor.floor] ?? "planks");
  for (const offset of [-98, -34, 34, 98]) {
    image(offset, offset === 34 || offset === -34 ? -65 : -53, "amber")
      .setOrigin(0.5)
      .setScale(0.64)
      .setAlpha(0.32)
      .setBlendMode("ADD");
  }
  for (const [index, x] of positions.entries()) {
    const item = decor.slots[index];
    if (item) {
      if (item === "starbloom" || item === "starlight") {
        image(x, -15, item === "starbloom" ? "mint" : "amber")
          .setOrigin(0.5)
          .setScale(0.47)
          .setAlpha(0.45)
          .setBlendMode("ADD");
      }
      image(x, 0, item);
    }
  }
  image(96, 0, "coffer")
    .setInteractive({ useHandCursor: true })
    .on(tap, () => open(true));
  layer.add(
    scene.add
      .zone(center, ROOM_Y - 24, 34, 48)
      .setInteractive({ useHandCursor: true })
      .on(tap, () => open(false))
  );
  return layer;
}
export function cottageView(
  scene: Phaser.Scene,
  open: (chest: boolean) => void
) {
  let rooms: Layout = [];
  let source = "";
  let current = 0;
  let layer: Phaser.GameObjects.Layer | undefined;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function reset() {
    layer?.destroy();
    layer = undefined;
    rooms = [];
    source = "";
    current = 0;
  }
  function draw(garden: Garden, room: number) {
    if (source === garden.layout && room === current) {
      return;
    }
    if (source !== garden.layout) {
      rooms = parseLayout(garden.layout);
      source = garden.layout;
    }
    const decor = rooms[room - 1];
    layer?.destroy();
    layer = decor ? interior(scene, room, decor, open) : undefined;
    if (room && current !== room && !reduced.matches) {
      flash(scene, "collect-burst", roomCenter(room), ROOM_Y);
    }
    current = room;
  }
  return {
    draw,
    reset,
    get rooms() {
      return rooms;
    },
  };
}

export function pasture(layer: Phaser.GameObjects.Layer, tend: () => void) {
  const { scene } = layer;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lastBeat = -1;
  const herd = animals.map((key, i) => {
    const animal = scene.add
      .image(0, HOME_Y, key)
      .setOrigin(0.5, 1)
      .setInteractive({ useHandCursor: true })
      .on(tap, tend);
    layer.add(animal);
    const x = HOME_X + (i ? 144 : -152);
    return (garden: Garden, beat: number) => {
      animal.setVisible(garden[key]);
      if (!garden[key]) {
        return;
      }
      const phase = reduced.matches ? 0 : beat * 0.06 + i;
      const walk = Math.sin(phase);
      animal.setX(x + Math.round(11 * walk)).setFlipX(Math.cos(phase) < 0);
      animal.setY(HOME_Y - Math.round(Math.max(0, Math.sin(phase * 12))));
    };
  });
  return (garden: Garden, beat: number) => {
    if (beat === lastBeat) {
      return;
    }
    lastBeat = beat;
    for (const move of herd) {
      move(garden, beat);
    }
  };
}
