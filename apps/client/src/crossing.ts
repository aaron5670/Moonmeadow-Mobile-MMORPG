import type { WorldState } from "@rpg/protocol";
import { COLUMNS, crossing, DEPTH, TILE } from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";

const start = crossing.site + 16;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

function landscape(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer) {
  const backdrop = scene.add.graphics().setPosition(start, DEPTH);
  layer.add(backdrop);
  backdrop.fillStyle(0x1d_1b_40).fillRect(-610, -228, 1120, 440);
  for (let i = 0; i < 100; i += 1) {
    const x = ((i * 127) % 1091) - 610;
    const y = -177 + ((i * 53) % 136);
    backdrop.fillStyle(0xff_ed_b5, i % 3 ? 0.65 : 1).fillRect(x, y, 1, 1);
  }
  for (const x of [start - 384, start + 128]) {
    layer.add(
      scene.add
        .image(x, DEPTH + 154, "whisper")
        .setOrigin(0.5, 1)
        .setTint(0x88_bf_df)
    );
  }
  const skirt = scene.add.graphics().setPosition(start, DEPTH);
  layer.add(skirt);
  skirt.fillStyle(0x14_28_3b).fillRect(-610, 0, 1120, 205);
  skirt.fillStyle(0x24_48_5b).fillRect(-610, 0, 1120, 19);
  skirt.fillStyle(0x33_86_86).fillRect(-610, 0, 1120, 5);
  skirt.fillStyle(0xa6_ff_db).fillRect(-610, 0, 1120, 1);
  for (let i = -96; i < 75; i += 1) {
    const n = Math.abs(i);
    skirt.fillStyle(0x16_2f_46).fillRect(i * 7, 5 + ((n * 11) % 10), 6, 12);
    skirt.fillStyle(0x2d_68_6f).fillRect(i * 7, 2, 2, 2 + (n % 6));
  }
  // Silver grains in the bank echo the outline on Mira’s map.
  skirt.fillStyle(0xc5_f4_ff);
  for (const [x, y] of [
    [-34, 7],
    [-28, 4],
    [-24, 6],
    [-22, 12],
    [-18, 8],
    [-15, 5],
    [-13, 7],
    [-11, 9],
    [-15, 10],
    [-15, 13],
    [-15, 16],
    [-9, 10],
    [-9, 13],
    [-9, 16],
    [-7, 9],
    [-9, 7],
    [-11, 5],
    [-4, 6],
    [-2, 12],
  ] as const) {
    skirt.fillRect(x, y, 2, 1);
  }
  layer.add(scene.add.image(start, DEPTH - 10, "bridge-creek").setOrigin(0));
  const trees = crossing.trees.map((x) => ({
    key: String((DEPTH / TILE) * COLUMNS + Math.floor(x / TILE)),
    tree: scene.add.image(x, DEPTH, "T").setOrigin(0.5, 1),
  }));
  for (const { tree } of trees) {
    layer.add(tree);
  }
  return trees;
}

export function crossingView(scene: Phaser.Scene) {
  const layer = scene.add.layer().setDepth(0.54);
  const trees = landscape(scene, layer);
  const deck = scene.add.graphics().setPosition(start, DEPTH);
  layer.add(deck);
  for (const x of [start - 3, start + 99]) {
    layer.add(scene.add.image(x, DEPTH + 5, "bridge-post").setOrigin(0.5, 1));
  }
  for (const x of [crossing.lookout - 25, crossing.lookout + 25]) {
    layer.add(scene.add.image(x, DEPTH, "spire").setOrigin(0.5, 1));
  }
  const star = scene.add
    .image(crossing.lookout, DEPTH - 56, "skyshard")
    .setScale(1.7);
  const halo = scene.add.image(star.x, star.y, "mint").setBlendMode("ADD");
  layer.add([star, halo]);
  const pointer = scene.add.image(0, DEPTH - 42, "bridge-marker");
  layer.add(pointer);
  let previous = -1;
  return {
    destroy: () => layer.destroy(),
    update(world: WorldState, wood: boolean) {
      const count = world.crossing;
      const complete = count === crossing.sections;
      for (const t of trees) {
        t.tree.setVisible(!world.harvested.has(t.key));
      }
      const tree = trees.findLast((t) => t.tree.visible);
      pointer.setVisible(!complete).setX(wood || !tree ? start : tree.tree.x);
      pointer.y = DEPTH - (wood || !tree ? 42 : 66);
      if (count === previous) {
        return;
      }
      halo.setAlpha(complete ? 0.55 : 0.1);
      star.setAlpha(complete ? 1 : 0.5);
      drawDeck(deck, count);
      if (previous >= 0 && count > previous && !reduced.matches) {
        layer.add(
          flash(scene, "collect-burst", start + count * 32 - 16, DEPTH - 16)
        );
      }
      previous = count;
    },
  };
}
export function crossingGuide(x: number, count: number, wood: number) {
  if (count === crossing.sections) {
    return x < crossing.lookout - 26
      ? "Crossing open · Star lookout →"
      : "Star lookout · A fallen star glows above the hills";
  }
  const hint = wood
    ? `Wood ×${wood} · Fit at the lantern →`
    : "← Gather wood from the trees";
  return `Willowbrook crossing · ${count}/3\n${hint}`;
}

function drawDeck(deck: Phaser.GameObjects.Graphics, count: number) {
  deck.clear();
  for (let i = 0; i < 3; i += 1) {
    const x = i * 32;
    deck.fillStyle(0x13_29_40).fillRect(x + 2, 0, 28, 5);
    deck.fillStyle(0xff_db_94).fillRect(x + 13, 1, 6, 2);
    if (i >= count) {
      continue;
    }
    deck.fillStyle(0x10_24_36).fillRect(x, 0, 32, 8);
    for (let j = 0; j < 4; j += 1) {
      const left = x + j * 8;
      deck.fillStyle(0x28_68_78).fillRect(left, 0, 7, 5);
      deck.fillStyle(0x7e_f4_ca).fillRect(left, 0, 7, 1);
      deck.fillStyle(0xd1_9a_62).fillRect(left, -11 + (j % 3), 8, 2);
    }
    deck.fillStyle(0x23_66_78).fillRect(x + 14, -15, 4, 16);
    deck.fillStyle(0xff_cb_70).fillRect(x + 13, -17, 6, 4);
    deck.fillStyle(0xff_ff_d6).fillRect(x + 15, -16, 2, 2);
  }
}
