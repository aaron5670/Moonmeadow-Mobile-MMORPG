import type { Inventory, WorldState } from "@rpg/protocol";
import { DEPTH, forest } from "@rpg/protocol";
import type Phaser from "phaser";
import { bridge } from "./bridge";
import { flash } from "./combat";
import type { Motion } from "./motion";

export function loadForest(scene: Phaser.Scene) {
  for (const key of [
    "whisper",
    "cascade",
    "skyshard",
    "warden",
    "belfry",
    "bridge-beam",
    "bridge-marker",
    "bridge-creek",
    "bridge-post",
    "bridge-board",
  ]) {
    scene.load.image(key, `/assets/${key}.png`);
  }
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
  image(forest.falls, 0, "cascade").setAlpha(0.72);
  const spray = Array.from({ length: 10 }, (_, i) => {
    const drop = scene.add.rectangle(
      forest.falls - 24 + 5 * i,
      DEPTH,
      1,
      3 + (i % 6),
      0xa6_ff_f2
    );
    layer.add(drop);
    return drop;
  });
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
  return { spray, echo, star, glow, moth };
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
  const { spray, echo, star, glow, moth } = landmarks(scene, layer);
  const crossing = bridge(scene, layer);
  const fight = sentry(scene, layer);
  const motes = Array.from({ length: 28 }, () => {
    const mote = scene.add.image(0, 0, "dust");
    layer.add(mote);
    return mote;
  });

  return {
    destroy: () => layer.destroy(),
    update(
      state: WorldState,
      bag: Inventory,
      time: number,
      motion: boolean,
      view: Motion
    ) {
      const t = motion ? time : 0;
      const beat = Math.sin(t / 350);
      crossing(view, state.bridge, bag, time, motion);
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
      spray.forEach((drop, i) => {
        const travel = (i * 37 + t * (0.075 + 0.006 * i)) % 90;
        drop
          .setY(DEPTH - 97 + Math.round(travel))
          .setAlpha(Math.min(0.72, travel / 12, (90 - travel) / 8));
      });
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
