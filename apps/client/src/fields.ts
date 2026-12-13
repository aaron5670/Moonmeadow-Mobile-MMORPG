import type { Garden, WorldState } from "@rpg/protocol";
import {
  destination,
  gateX,
  goodsFromFarm,
  guides,
  lots,
  season,
  seasons,
  surfaceY,
  villagers,
} from "@rpg/protocol";
import type Phaser from "phaser";

export function loadFarm(scene: Phaser.Scene) {
  for (const key of [
    "sprout",
    "cottage",
    ...seasons.map((s) => s.name.toLowerCase()),
    ...goodsFromFarm,
  ]) {
    if (key !== "deed") {
      scene.load.image(key, `/assets/${key}.png`);
    }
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
function trail(
  scene: Phaser.Scene,
  skyline: string,
  visit: (plot: number) => void
) {
  const brush = scene.add.graphics().setDepth(0.15);
  town(brush, skyline);
  post(brush, 4076, 384);
  scene.add
    .zone(4076, 365, 24, 36)
    .setInteractive({ useHandCursor: true })
    .on("pointerup", () => visit(0));
  arch(brush, gateX, surfaceY(skyline, gateX));
  const signs = [
    label(scene, 4104, 338, "← Willowbrook  ·  Hollow →")
      .setInteractive({ useHandCursor: true })
      .on("pointerup", () => visit(0)),
    label(scene, gateX, surfaceY(skyline, gateX) - 48, "Crystal Hollow"),
    label(scene, 3800, surfaceY(skyline, 3800) - 83, "✦ Willowbrook ✦"),
  ];
  return () => {
    for (const sign of signs) {
      fitSign(sign);
    }
  };
}
function bedView(scene: Phaser.Scene, skyline: string, x: number) {
  const y = surfaceY(skyline, x);
  const soil = scene.add.graphics().setPosition(x, y).setDepth(0.46);
  soil.fillStyle(0x39_1e_32).fillRect(-12, -3, 24, 7);
  soil.fillStyle(0xa3_54_42).fillRect(-11, -2, 22, 4);
  soil.fillStyle(0xf4_9c_55).fillRect(-11, -2, 22, 1);
  for (let i = -9; i < 11; i += 5) {
    soil.fillStyle(0x67_2c_37).fillRect(i, 0, 3, 2);
  }
  const plant = scene.add
    .image(x, y - 1, "sprout")
    .setOrigin(0.5, 1)
    .setDepth(0.49);
  return (crop: string, at: number, now: number) => {
    plant.setVisible(Boolean(crop));
    if (!crop) {
      return;
    }
    const ripe = at > 0 && now >= at;
    plant
      .setTexture(ripe ? crop : "sprout")
      .setScale(at ? 1 : 0.6)
      .setAlpha(at ? 1 : 0.65);
  };
}
function plotView(
  scene: Phaser.Scene,
  skyline: string,
  index: number,
  visit: (plot: number) => void
) {
  const x = destination(index);
  const y = surfaceY(skyline, x);
  const available = `Plot ${index} · Available`;
  const title = label(scene, x, y - 62, available);
  title
    .setInteractive({ useHandCursor: true })
    .on("pointerup", () => visit(index));
  const sign = scene.add.graphics().setDepth(0.2);
  post(sign, x - 19, surfaceY(skyline, x - 19));
  const picture = (offset: number, key: string) =>
    scene.add
      .image(x + offset, surfaceY(skyline, x + offset), key)
      .setOrigin(0.5, 1)
      .setDepth(0.4)
      .setVisible(false);
  scene.add
    .zone(x - 19, surfaceY(skyline, x - 19) - 24, 32, 28)
    .setInteractive({ useHandCursor: true })
    .on("pointerup", () => visit(index));
  const tree = picture(-67, "spring");
  const house = picture(67, "cottage")
    .setInteractive({ useHandCursor: true })
    .on("pointerup", () => visit(index));
  const porch = scene.add.graphics().setDepth(0.25).setVisible(false);
  foundation(porch, skyline, house.x, 20);
  const bench = picture(-45, "bench");
  const planter = picture(43, "planter");
  const fruits = [
    [-15, -24],
    [9, -18],
    [-5, -38],
    [16, -32],
  ].map(([dx, dy]) =>
    scene.add
      .image(tree.x + (dx ?? 0), tree.y + (dy ?? 0), "cherry")
      .setDepth(0.41)
      .setScale(0.8)
      .setVisible(false)
  );
  const left = bedView(scene, skyline, x - 23);
  const right = bedView(scene, skyline, x + 23);
  let revision = 0;
  function update(garden: Garden, now: number) {
    ({ revision } = garden);
    porch.setVisible(true);
    title.setText(garden.title);
    sign.setVisible(false);
    const current = season(now);
    tree.setVisible(true).setTexture(current.name.toLowerCase());
    house.setVisible(true);
    for (const item of fruits) {
      item.setTexture(current.fruit).setVisible(now >= garden.pickAt);
    }
    bench.setVisible(garden.bench);
    planter.setVisible(garden.planter);
    left(garden.left, garden.leftAt, now);
    right(garden.right, garden.rightAt, now);
  }
  return {
    title,
    update,
    clear() {
      revision = 0;
      title.setText(available);
      sign.setVisible(true);
      for (const item of [porch, tree, house, bench, planter, ...fruits]) {
        item.setVisible(false);
      }
      left("", 0, 0);
      right("", 0, 0);
    },
    get revision() {
      return revision;
    },
  };
}
export function fields(scene: Phaser.Scene, visit: (plot: number) => void) {
  let road: ReturnType<typeof trail> | undefined;
  const farms = new Map<number, ReturnType<typeof plotView>>();
  let last = -1;
  return (state: WorldState) => {
    if (!state.skyline) {
      return;
    }
    const { midPoint } = scene.cameras.main;
    road ??= trail(scene, state.skyline, visit);
    road();
    const tick = state.epoch !== last;
    last = state.epoch;
    for (let index = 1; index <= lots.length; index += 1) {
      if (Math.abs(midPoint.x - destination(index)) > 380) {
        continue;
      }
      const existing = farms.get(index);
      const view = existing ?? plotView(scene, state.skyline, index, visit);
      if (!existing) {
        farms.set(index, view);
      }
      const garden = state.plots.get(String(index));
      if (garden && (tick || garden.revision !== view.revision)) {
        view.update(garden, state.epoch);
      } else if (!garden && view.revision) {
        view.clear();
      }
      fitSign(view.title);
    }
  };
}
