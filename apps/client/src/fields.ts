import type { Garden, HomeSummary, WorldState } from "@rpg/protocol";
import {
  gateX,
  goodsFromFarm,
  guides,
  HOME_X,
  HOME_Y,
  season,
  seasons,
  surfaceY,
  villagers,
  WALK_X,
} from "@rpg/protocol";
import Phaser from "phaser";
import { loadCottage, pasture } from "./cottage";

export function loadFarm(scene: Phaser.Scene) {
  loadCottage(scene);
  for (const key of [
    "moon-gate",
    "moon-crest",
    "walk-lantern",
    "sprout",
    "cottage",
    ...seasons.map((s) => s.name.toLowerCase()),
    ...goodsFromFarm,
  ]) {
    scene.load.image(key, `/assets/${key}.png`);
  }
}
function label(scene: Phaser.Scene, x: number, y: number, title: string) {
  return scene.add
    .text(x, y, title, {
      fontFamily: "monospace",
      fontSize: "13px",
      fontStyle: "bold",
      color: "#ffdf9f",
      backgroundColor: "#19172de8",
      padding: { x: 6, y: 3 },
    })
    .setDepth(1.7)
    .setOrigin(0.5, 1);
}
type Brush = Phaser.GameObjects.Graphics;
// Signs sit above the scenery, below the fixed HUD. Show the whole text or none of it.
export function fitSign(sign: Phaser.GameObjects.Text) {
  const { midPoint, width, height, zoom } = sign.scene.cameras.main;
  const offset = Math.abs((sign.x - midPoint.x) * zoom);
  const margin = width / 2 - offset - sign.width / 2;
  const top = height / 2 + (sign.y - midPoint.y) * zoom - sign.height;
  sign.setScale(1 / zoom).setVisible(margin > 4 && (top > 60 || margin > 220));
}
function post(g: Brush, x: number, y: number) {
  g.fillStyle(0x29_18_32).fillRect(x - 2, y - 31, 5, 31);
  g.fillStyle(0xa0_56_47).fillRect(x, y - 30, 2, 30);
  for (const side of [-1, 1]) {
    const top = y - 23 + side * 5;
    g.fillStyle(0x29_18_32).fillRect(x - 11, top, 23, 9);
    g.fillStyle(0x97_55_47).fillRect(x - 10, top + 1, 21, 6);
    g.fillStyle(0xe0_92_55).fillRect(x - 10, top + 1, 21, 1);
    g.fillStyle(0xff_df_8b).fillRect(x - 5, top + 4, 11, 1);
    for (let i = 0; i < 3; i += 1) {
      g.fillRect(x + side * (5 - i), top + 4 - i, 2, 1).fillRect(
        x + side * (5 - i),
        top + 4 + i,
        2,
        1
      );
    }
  }
}
function arch(g: Brush, x: number, y: number) {
  g.fillStyle(0x17_14_2c)
    .fillRect(x - 24, y - 31, 48, 31)
    .fillRect(x - 16, y - 42, 32, 12);
  for (let i = 0; i < 6; i += 1) {
    const height = 26 - i * 2;
    g.fillStyle(0x32_26_5c + i * 0x07_08_10).fillRect(
      x - 13 + i * 2,
      y - height,
      26 - i * 4,
      height
    );
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const left = x + side * (20 - Math.max(0, i - 2) * 4) - 5;
      g.fillStyle(0x20_1c_39).fillRect(left - 1, y - i * 8 - 9, 13, 9);
      g.fillStyle(0x62_5e_89).fillRect(left, y - i * 8 - 8, 11, 5);
      g.fillStyle(0x94_84_b8).fillRect(left, y - i * 8 - 8, 11, 1);
    }
  }
  for (let i = -6; i <= 6; i += 1) {
    const w = 6 - Math.abs(i);
    g.fillStyle(0x73_ee_d9).fillRect(x - w, y - 39 + i, w * 2 + 1, 1);
    g.fillStyle(0xc8_ff_e8).fillRect(x, y - 39 + i, w + 1, 1);
  }
}
// Plank foundations bridge a one-tile change of elevation on saved maps.
function foundation(g: Brush, skyline: string, x: number, span: number) {
  const y = surfaceY(skyline, x);
  for (let offset = -span; offset < span; offset += 4) {
    const base = surfaceY(skyline, x + offset);
    if (base <= y) {
      continue;
    }
    g.fillStyle(0x39_26_3e).fillRect(x + offset, y, 4, base - y);
    g.fillStyle(0x73_42_51).fillRect(x + offset, y, 3, base - y);
  }
  g.fillStyle(0x42_26_3c).fillRect(x - span, y - 1, span * 2, 4);
  g.fillStyle(0xc1_80_58).fillRect(x - span, y - 1, span * 2, 1);
}
function streetLamp(g: Brush, x: number, y: number) {
  g.fillStyle(0x35_21_3a).fillRect(x - 2, y - 35, 5, 35);
  g.fillStyle(0xa8_59_46).fillRect(x - 1, y - 33, 2, 33);
  g.fillStyle(0x33_18_36)
    .fillRect(x - 5, y - 37, 11, 14)
    .fillRect(x - 7, y - 36, 15, 3);
  g.fillStyle(0xad_53_50).fillRect(x - 4, y - 38, 9, 3);
  g.fillStyle(0xff_9a_52).fillRect(x - 3, y - 33, 7, 8);
  g.fillStyle(0xff_ed_9b).fillRect(x - 2, y - 32, 4, 6);
  for (let r = 20; r > 3; r -= 3) {
    g.fillStyle(0xff_bb_56, 0.07).fillCircle(x, y - 30, r);
  }
}
function town(g: Brush, skyline: string) {
  for (let col = 227; col <= 247; col += 1) {
    const x = col * 16;
    const y = surfaceY(skyline, x);
    g.fillStyle(0x4c_33_44).fillRect(x, y, 16, 6);
    g.fillStyle(0xbc_79_60).fillRect(x, y, 15, 3);
    g.fillStyle(0xe1_a9_6c).fillRect(x, y, 12, 1);
    g.fillStyle(0x59_2f_3a)
      .fillRect(x, y - 10, 16, 3)
      .fillRect(x + 1, y - 14, 4, 14);
    g.fillStyle(0xda_90_5e).fillRect(x + 1, y - 14, 4, 2);
  }
  for (const id of villagers) {
    foundation(g, skyline, guides[id].x, 24);
  }
  for (const x of [guides.elara.x - 42, guides.bram.x + 42]) {
    streetLamp(g, x, surfaceY(skyline, x));
  }
  for (const x of [guides.elara.x, guides.mira.x]) {
    const y = surfaceY(skyline, x) - 49;
    const end = surfaceY(skyline, x + 96) - 49;
    for (let i = 0; i < 96; i += 1) {
      const height = Math.round(
        y + ((end - y) * i) / 96 + 12 * Math.sin((Math.PI * i) / 96)
      );
      g.fillStyle(0x35_1b_36).fillRect(x + i, height, 1, 1);
      if (i > 22 && i < 74) {
        const width = 5 - Math.abs((i % 12) - 6);
        if (width > 0) {
          g.fillStyle(i % 24 > 11 ? 0xff_be_5b : 0xec_68_75).fillRect(
            x + i,
            height + 1,
            1,
            width + 1
          );
        }
      }
    }
  }
}
type Layer = Phaser.GameObjects.Layer;
type Visit = (home?: HomeSummary) => void;
const tap = Phaser.Input.Events.GAMEOBJECT_POINTER_UP;
function shine(g: Brush, x: number, y: number) {
  for (let r = 19; r > 2; r -= 3) {
    g.fillStyle(0xff_b4_54, 0.07).fillCircle(x, y, r);
  }
}
function moonGate(layer: Layer, x: number, y: number, open: () => void) {
  const { scene } = layer;
  const gate = scene.add
    .image(x, y, "moon-gate")
    .setOrigin(0.5, 1)
    .setInteractive({ useHandCursor: true })
    .on(tap, open);
  const crest = scene.add.image(x, y - 44, "moon-crest");
  const lights = scene.add.graphics();
  shine(lights, x - 26, y - 25);
  shine(lights, x + 26, y - 25);
  layer.add([gate, crest, lights]);
}
function trail(layer: Layer, skyline: string, visit: Visit) {
  const { scene } = layer;
  const brush = scene.add.graphics().setDepth(-1);
  town(brush, skyline);
  post(brush, 4076, 384);
  const open = () => visit();
  const zone = scene.add
    .zone(4076, 365, 32, 36)
    .setInteractive({ useHandCursor: true })
    .on(tap, open);
  arch(brush, gateX, surfaceY(skyline, gateX));
  const y = surfaceY(skyline, WALK_X);
  foundation(brush, skyline, WALK_X, 24);
  moonGate(layer, WALK_X, y, open);
  const signs = [
    label(scene, 4104, 338, "← Willowbrook  ·  Hollow →")
      .setInteractive({ useHandCursor: true })
      .on(tap, open),
    label(scene, gateX, surfaceY(skyline, gateX) - 48, "Crystal Hollow"),
    label(scene, 3800, surfaceY(skyline, 3800) - 83, "✦ Willowbrook ✦"),
    label(scene, WALK_X, y - 62, "Lantern Walk")
      .setInteractive({ useHandCursor: true })
      .on(tap, open),
  ];
  layer.add([brush, zone, ...signs]);
  return signs;
}
// The first lanterns flank the gate. The rest follow the western trail.
function lanternX(index: number) {
  return WALK_X + (index === 1 ? 64 : -64 - 80 * Math.max(0, index - 1));
}
export function nearbyLantern(x: number, homes: readonly HomeSummary[]) {
  return homes.find((_, index) => Math.abs(x - lanternX(index)) <= 23);
}
function lanterns(
  layer: Layer,
  skyline: string,
  homes: readonly HomeSummary[],
  visit: Visit
) {
  const { scene } = layer;
  const lights = scene.add.graphics().setDepth(-1);
  layer.add(lights);
  return homes.map((home, index) => {
    const x = lanternX(index);
    const y = surfaceY(skyline, x);
    const select = () => visit(home);
    const lamp = scene.add
      .image(x, y, "walk-lantern")
      .setOrigin(0.5, 1)
      .setInteractive({ useHandCursor: true })
      .on(tap, select);
    const icon = scene.add.image(x, y - 31, home.motif);
    const title = label(
      scene,
      x,
      y - 52,
      home.pinned ? `★ ${home.name}` : home.name
    )
      .setInteractive({ useHandCursor: true })
      .on(tap, select);
    shine(lights, x, y - 31);
    layer.add([lamp, icon, title]);
    return title;
  });
}
function bedView(layer: Layer, x: number) {
  const { scene } = layer;
  const soil = scene.add.graphics().setPosition(x, HOME_Y);
  soil.fillStyle(0x39_1e_32).fillRect(-12, -3, 24, 7);
  soil.fillStyle(0xa3_54_42).fillRect(-11, -2, 22, 4);
  soil.fillStyle(0xf4_9c_55).fillRect(-11, -2, 22, 1);
  for (let i = -9; i < 11; i += 5) {
    soil.fillStyle(0x67_2c_37).fillRect(i, 0, 3, 2);
  }
  const plant = scene.add.image(x, HOME_Y - 1, "sprout").setOrigin(0.5, 1);
  layer.add([soil, plant]);
  return (crop: string, at: number, now: number) => {
    plant.setVisible(Boolean(crop));
    if (crop) {
      plant
        .setTexture(at > 0 && now >= at ? crop : "sprout")
        .setScale(at ? 1 : 0.6)
        .setAlpha(at ? 1 : 0.65);
    }
  };
}
// Short lengths of fence leave the gate, beds and player-built objects clear.
function borders(layer: Layer) {
  const fence = layer.scene.add.graphics().setDepth(-1);
  layer.add(fence);
  for (const start of [HOME_X - 166, HOME_X + 82]) {
    fence.fillStyle(0x35_21_3a).fillRect(start, HOME_Y - 9, 48, 4);
    fence.fillStyle(0xad_5d_49).fillRect(start, HOME_Y - 8, 48, 2);
    for (let i = 0; i < 5; i += 1) {
      const x = start + 12 * i;
      fence.fillStyle(0x35_21_3a).fillRect(x - 2, HOME_Y - 12, 5, 12);
      fence.fillStyle(0x97_51_46).fillRect(x - 1, HOME_Y - 11, 3, 10);
      fence.fillStyle(0xea_9e_67).fillRect(x - 1, HOME_Y - 11, 3, 2);
      fence
        .fillStyle(0x28_77_67)
        .fillRect(x + 3, HOME_Y - 4, 2, 4)
        .fillRect(x + 6, HOME_Y - 6, 1, 6);
      fence
        .fillStyle(i % 2 ? 0xff_b3_86 : 0xcb_96_de)
        .fillRect(x + 5, HOME_Y - 7, 3, 2);
    }
  }
}
function orchard(
  layer: Layer,
  open: () => void,
  tend: () => void,
  enter: () => void
) {
  const { scene } = layer;
  const picture = (offset: number, key: string) => {
    const item = scene.add
      .image(HOME_X + offset, HOME_Y, key)
      .setOrigin(0.5, 1);
    layer.add(item);
    return item;
  };
  borders(layer);
  moonGate(layer, HOME_X - 112, HOME_Y, open);
  picture(-10, "cottage")
    .setInteractive({ useHandCursor: true })
    .on(tap, enter);
  const bench = picture(-50, "bench");
  const planter = picture(12, "planter");
  const tree = picture(104, "spring");
  const fruits = (
    [
      [-15, -24],
      [9, -18],
      [-5, -38],
      [16, -32],
    ] as const
  ).map(([dx, dy]) =>
    scene.add.image(tree.x + dx, tree.y + dy, "cherry").setScale(0.8)
  );
  layer.add(fruits);
  const left = bedView(layer, HOME_X + 30);
  const right = bedView(layer, HOME_X + 62);
  const gardenZone = scene.add
    .zone(HOME_X + 74, HOME_Y - 13, 112, 32)
    .setInteractive({ useHandCursor: true })
    .on(tap, tend);
  layer.add(gardenZone);
  return (garden: Garden, now: number) => {
    const current = season(now);
    tree.setTexture(current.name.toLowerCase());
    for (const item of fruits) {
      item.setTexture(current.fruit).setVisible(now >= garden.pickAt);
    }
    bench.setVisible(garden.bench);
    planter.setVisible(garden.planter);
    left(garden.left, garden.leftAt, now);
    right(garden.right, garden.rightAt, now);
  };
}
export function fields(
  scene: Phaser.Scene,
  visit: Visit,
  tend: () => void,
  enter: () => void
) {
  let herd: ReturnType<typeof pasture> | undefined;
  let layer: Layer | undefined;
  let lights: Layer | undefined;
  let signs: Phaser.GameObjects.Text[] = [];
  let labels: Phaser.GameObjects.Text[] = [];
  let update: ReturnType<typeof orchard> | undefined;
  let current: readonly HomeSummary[] | undefined;
  let last = -1;
  let revision = -1;
  function reset() {
    layer?.destroy();
    lights?.destroy();
    layer = undefined;
    lights = undefined;
    update = undefined;
    herd = undefined;
    current = undefined;
    signs = [];
    labels = [];
    last = -1;
    revision = -1;
  }
  function draw(state: WorldState, homes: readonly HomeSummary[]) {
    if (state.area === "home") {
      const garden = state.gardens.get("yard");
      if (garden && (last !== state.epoch || revision !== garden.revision)) {
        // The bordering fence sits behind the buildings players place.
        layer ??= scene.add.layer().setDepth(-0.3);
        update ??= orchard(layer, () => visit(), tend, enter);
        herd ??= pasture(layer, tend);
        update(garden, state.epoch);
        ({ revision } = garden);
        last = state.epoch;
      }
      if (garden) {
        herd?.(garden, Math.floor(scene.time.now / 100));
      }
      return;
    }
    if (!state.skyline) {
      return;
    }
    if (!layer) {
      layer = scene.add.layer().setDepth(0.15);
      signs = trail(layer, state.skyline, visit);
    }
    if (current !== homes) {
      lights?.destroy();
      lights = scene.add.layer().setDepth(0.2);
      labels = lanterns(lights, state.skyline, homes, visit);
      current = homes;
    }
    for (const sign of signs) {
      fitSign(sign);
    }
    for (const sign of labels) {
      fitSign(sign);
    }
  }
  return { draw, reset };
}
