import type { Inventory, WorldState } from "@rpg/protocol";
import { DEPTH, forest } from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";

export function loadForest(scene: Phaser.Scene) {
  for (const key of ["whisper", "cascade", "skyshard", "warden", "belfry"]) {
    scene.load.image(key, `/assets/${key}.png`);
  }
}
function bridge(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer) {
  const x = forest.bridge + 16;
  const g = scene.add.graphics().setPosition(x, DEPTH);
  layer.add(g);
  g.fillStyle(0x10_0f_25).fillRect(0, -12, 96, 98);
  g.fillStyle(0x17_4b_5a).fillRect(0, 32, 96, 12);
  g.fillStyle(0x2d_93_84).fillRect(0, 32, 96, 2);
  for (let i = 0; i < 18; i += 1) {
    g.fillStyle(0x75_e9_cf, 0.65).fillRect(
      (i * 37) % 86,
      33 + ((i * 7) % 11),
      6,
      1
    );
  }
  for (const post of [-6, 96]) {
    g.fillStyle(0x2d_1a_35).fillRect(post, -19, 6, 32);
    g.fillStyle(0x9b_56_42).fillRect(post + 1, -18, 4, 30);
    g.fillStyle(0xff_c0_73).fillRect(post, -17, 6, 3);
  }
  return [0, 32, 64].map((offset) => {
    const planks = scene.add.graphics().setPosition(x + offset, DEPTH);
    layer.add(planks);
    planks.fillStyle(0x54_32_48).fillRect(0, 0, 32, 7).fillRect(0, -13, 32, 2);
    planks.fillStyle(0xf0_b9_6b).fillRect(0, -13, 32, 1);
    for (let i = 0; i < 32; i += 8) {
      planks.fillStyle(0xbe_70_49).fillRect(i, 0, 7, 5).fillRect(i, -12, 1, 13);
      planks.fillStyle(0xff_cf_7c).fillRect(i, 0, 7, 1);
    }
    return planks;
  });
}
function landmarks(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer) {
  const image = (x: number, y: number, key: string) => {
    const item = scene.add.image(x, DEPTH + y, key).setOrigin(0.5, 1);
    layer.add(item);
    return item;
  };
  layer.add(scene.add.rectangle(1536, DEPTH - 219, 2048, 96, 0x18_18_36));
  for (const x of [768, 1280, 1792, 2304]) {
    image(x, 172, "whisper");
  }
  const cascade = image(forest.falls, 0, "cascade").setAlpha(0.72);
  const ledge = scene.add.graphics().setPosition(forest.ledge, DEPTH - 32);
  layer.add(ledge);
  ledge.fillStyle(0x12_27_3d).fillRect(-32, 0, 64, 7);
  ledge.fillStyle(0x32_93_88).fillRect(-32, 0, 64, 3);
  for (let i = -31; i < 32; i += 6) {
    ledge.fillStyle(0x23_66_74).fillRect(i, 3, 3, 7 + (i % 5));
    ledge.fillStyle(0xa6_ff_d3).fillRect(i, 0, 4, 1);
  }
  image(forest.berries, 0, "sprout").setScale(1.7);
  image(forest.berries, -5, "cherry");
  const logs = scene.add.graphics().setPosition(forest.logs, DEPTH);
  layer.add(logs);
  for (const [x, y] of [
    [-16, -5],
    [-10, -11],
    [-20, -16],
  ] as const) {
    logs.fillStyle(0x22_17_32).fillRect(x, y, 30, 7);
    logs.fillStyle(0x97_49_45).fillRect(x, y + 1, 28, 5);
    logs.fillStyle(0xe4_8a_56).fillRect(x, y + 1, 26, 1);
    logs.fillStyle(0xff_cf_75).fillCircle(x + 27, y + 3, 3);
    logs.fillStyle(0xb6_60_44).fillCircle(x + 27, y + 3, 1);
  }
  image(forest.bell, 0, "belfry");
  image(forest.bell, -23, "amber")
    .setOrigin(0.5)
    .setAlpha(0.32)
    .setBlendMode("ADD");
  for (const offset of [-24, 24]) {
    image(forest.star + offset, 0, "spire")
      .setAlpha(0.6)
      .setScale(0.8);
  }
  const echo = image(forest.ledge, -39, "skyshard");
  const star = image(forest.star, -4, "skyshard");
  const glow = image(forest.star, -19, "mint")
    .setOrigin(0.5)
    .setBlendMode("ADD");
  const moth = image(forest.ledge, -55, "life").setFrame(3);
  return { cascade, echo, star, glow, moth };
}
function sentry(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer) {
  const zone = scene.add.rectangle(
    forest.guardian,
    DEPTH - 4,
    168,
    8,
    0xff_56_69
  );
  const warden = scene.add
    .image(forest.guardian, DEPTH, "warden")
    .setOrigin(0.5, 1);
  layer.add([zone, warden]);
  let hp = 0;
  let wave = "";
  return (state: WorldState, beat: number, motion: boolean) => {
    if (hp > 0 && !state.keeper && motion) {
      flash(scene, "mana-burst", forest.guardian, DEPTH);
    }
    if (state.wave === "strike" && wave !== state.wave && motion) {
      flash(scene, "mana-burst", forest.guardian, DEPTH);
    }
    hp = state.keeper;
    ({ wave } = state);
    warden.setVisible(hp > 0).setY(DEPTH - 3 - Math.round(beat * 3));
    zone.setVisible(Boolean(wave)).setAlpha(wave === "strike" ? 0.95 : 0.54);
    warden.setTint(wave ? 0xff_93_83 : 0xff_ff_ff);
  };
}
export function woodland(scene: Phaser.Scene) {
  const layer = scene.add.layer().setDepth(0.54);
  const { cascade, echo, star, glow, moth } = landmarks(scene, layer);
  const pieces = bridge(scene, layer);
  const fight = sentry(scene, layer);
  const motes = Array.from({ length: 28 }, () => {
    const mote = scene.add.image(0, 0, "dust");
    layer.add(mote);
    return mote;
  });
  let built = -1;
  return {
    destroy: () => layer.destroy(),
    update(state: WorldState, bag: Inventory, time: number, motion: boolean) {
      const t = motion ? time : 0;
      const beat = Math.sin(t / 350);
      if (built !== state.bridge) {
        pieces.forEach((piece, index) => {
          piece.setVisible(index < state.bridge);
        });
        if (built >= 0 && motion) {
          flash(
            scene,
            "collect-burst",
            forest.bridge + state.bridge * 32,
            DEPTH
          );
        }
        built = state.bridge;
      }
      const bright = state.phase === "afterglow";
      star
        .setVisible(bright || state.keeper > 0)
        .setScale(bright ? 2 : 1.2)
        .setY(DEPTH - (bright ? 43 : 6) + Math.round(beat * 3));
      glow
        .setY(star.y - star.displayHeight / 2)
        .setVisible(star.visible)
        .setAlpha(0.4 + beat * 0.09);
      echo.setVisible(bag.bond === 2).setY(DEPTH - 38 + Math.round(beat * 2));
      moth
        .setVisible(Boolean(bag.bond) && !bag.echo)
        .setPosition(
          forest.ledge - 40 + Math.round(18 * beat),
          DEPTH - 47 + Math.round(4 * Math.sin(t / 210))
        );
      cascade.setY(DEPTH + (Math.floor(t / 65) % 4));
      fight(state, beat, motion);
      motes.forEach((mote, i) => {
        mote.setPosition(
          forest.start +
            ((i * 79) % 1024) +
            Math.round(Math.sin(t / 960 + i) * 10),
          DEPTH - 7 - ((i * 47) % 64) + Math.round(beat * 3)
        );
        mote.setAlpha(0.62 + 0.36 * Math.sin(i + t / 580));
      });
    },
  };
}
