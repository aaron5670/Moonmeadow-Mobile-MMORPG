import type { WorldState } from "@rpg/protocol";
import { hill, sheltered } from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

function paintRidges(sky: Phaser.GameObjects.Graphics) {
  for (const [color, base, step] of [
    [0x48_45_78, 90, 8],
    [0x2d_37_5d, 54, 5],
    [0x18_29_40, 26, 3],
  ] as const) {
    sky.fillStyle(color);
    for (let x = -670; x < 670; x += step) {
      const offset = Math.sin((x + base) / 27) + Math.cos(x / 53);
      const h = base + Math.floor(offset * step * 2);
      sky.fillRect(x, -h, step, h);
    }
  }
}

export function hillView(scene: Phaser.Scene, chime: () => void) {
  const layer = scene.add.layer().setDepth(0.54);
  const sky = scene.add.graphics().setPosition(hill.center, hill.ground);
  layer.add(sky);
  sky.fillStyle(0x15_19_32).fillRect(-670, -480, 1340, 480);
  for (let i = 0; i < 18; i += 1) {
    sky
      .fillStyle(0x71_60_a3, 0.12)
      .fillRect(-670, -212 + i * 9, 1340, 212 - i * 9);
  }
  for (let i = 0; i < 180; i += 1) {
    const x = ((i * 89) % 1333) - 666;
    const y = (-(i * 71) % 273) - 30;
    sky.fillStyle(0xff_ed_b5, i % 3 ? 0.65 : 1).fillRect(x, y, 1, 1);
    if (!(i % 11)) {
      sky.fillRect(x - 1, y, 3, 1).fillRect(x, y - 1, 1, 3);
    }
  }
  const moonX = -127;
  sky.fillStyle(0x99_de_f2, 0.13).fillCircle(moonX, -76, 32);
  sky.fillStyle(0xb9_f7_fe).fillCircle(moonX, -76, 22);
  sky.fillStyle(0x70_64_a4).fillCircle(moonX + 7, -81, 20);
  paintRidges(sky);
  sky.fillStyle(0x14_21_33).fillRect(-670, 0, 1340, 440);
  for (let i = -85; i < 85; i += 1) {
    const x = i * 8;
    const deep = Math.abs(i * 11) % 7;
    sky.fillStyle(0x21_39_54).fillRect(x, 0, 8, 11 + deep);
    sky.fillStyle(0x34_61_6a).fillRect(x, 0, 7, 5 + deep);
    sky.fillStyle(0x6b_b2_b4).fillRect(x, 0, 8, 3);
    sky.fillStyle(0xb1_f4_d0).fillRect(x, 0, 7, 1);
  }
  const place = (x: number, key: string) =>
    layer.add(scene.add.image(x, hill.ground, key).setOrigin(0.5, 1));
  for (const x of [hill.center - 256, hill.center + 256]) {
    place(x, "spire");
    place(x - 10, "sprout");
    place(x + 12, "sprout");
  }
  place(hill.gate, "moon-gate");
  layer.add(
    scene.add
      .image(hill.gate, hill.ground - 18, "mint")
      .setBlendMode("ADD")
      .setAlpha(0.5)
  );
  if (!reduced.matches) {
    layer.add(flash(scene, "collect-burst", hill.gate, hill.ground - 20));
  }
  place(hill.center, "belfry");
  const zone = scene.add.rectangle(
    hill.guardian,
    hill.ground - 3,
    hill.radius * 2,
    6,
    0xff_6a_62
  );
  place(hill.beacon, "spire");
  const glow = scene.add
    .image(hill.beacon, hill.ground - 36, "mint")
    .setBlendMode("ADD")
    .setAlpha(0.5);
  const flame = scene.add
    .image(hill.beacon, hill.ground - 36, "skyshard")
    .setScale(1.35);
  const refuge = scene.add.graphics().setPosition(hill.shelter, hill.ground);
  const w = hill.width;
  refuge.fillStyle(0x56_ff_cf, 0.28).fillRect(-w, -34, 2 * w + 1, 34);
  refuge.fillStyle(0x89_ff_e0).fillRect(-w, -6, 2 * w + 1, 6);
  for (const x of [-w, w]) {
    refuge.fillRect(x, -34, 1, 34).fillRect(x - 2, -35, 5, 3);
  }
  layer.add([glow, flame, refuge]);
  let lit: boolean | undefined;
  const foe = scene.add
    .image(hill.guardian, hill.ground, "warden")
    .setOrigin(0.5, 1)
    .setScale(1.35);
  const meter = scene.add
    .rectangle(hill.guardian - 23, hill.ground - 56, 46, 3, 0x21_16_38)
    .setOrigin(0);
  const bar = scene.add
    .rectangle(hill.guardian - 22, hill.ground - 55, 44, 1, 0xff_c7_63)
    .setOrigin(0);
  const star = scene.add
    .image(hill.guardian, hill.ground - 28, "skyshard")
    .setScale(1.5);
  layer.add([zone, foe, meter, bar, star]);
  let phase: string | undefined;
  let wave = "";
  return {
    destroy: () => layer.destroy(),
    update(world: WorldState) {
      const battle = world.hillPhase === "battle";
      const motion = !reduced.matches;
      glow.setVisible(world.hillLit);
      flame.setVisible(world.hillLit);
      refuge.setVisible(world.hillLit);
      if (motion && lit === false && world.hillLit) {
        layer.add(flash(scene, "collect-burst", hill.beacon, hill.ground - 35));
      }
      lit = world.hillLit;
      zone
        .setVisible(Boolean(world.hillWave))
        .setAlpha(world.hillWave === "strike" ? 0.95 : 0.48);
      foe.setVisible(battle).setTint(world.hillWave ? 0xff_91_83 : 0xff_ff_ff);
      meter.setVisible(battle);
      bar
        .setVisible(battle)
        .setScale(world.hillHp / Math.max(1, world.hillMax), 1);
      star.setVisible(
        world.hillPhase === "afterglow" || world.hillPhase === "falling"
      );
      if (
        phase !== undefined &&
        phase !== world.hillPhase &&
        world.hillPhase === "falling"
      ) {
        chime();
        if (motion) {
          layer.add(flash(scene, "star-fall", hill.guardian, hill.ground));
        }
      }
      if (
        phase !== undefined &&
        motion &&
        wave !== world.hillWave &&
        world.hillWave === "strike"
      ) {
        layer.add(flash(scene, "mana-burst", hill.guardian, hill.ground));
      }
      phase = world.hillPhase;
      wave = world.hillWave;
    },
  };
}

function battleTip(world: WorldState, x: number) {
  const dx = hill.guardian - x;
  if (world.hillLit && sheltered(x)) {
    return "Safe here";
  }
  if (Math.abs(dx) > hill.radius) {
    if (Math.abs(x - hill.beacon) <= 20) {
      return world.hillLit ? "Shelter lit" : "Light the beacon";
    }
    return dx > 0 ? "Beacon →" : "← Move left";
  }
  if (world.hillWave === "jump") {
    return "Jump now!";
  }
  if (world.hillWave === "warning") {
    return "Wave incoming!";
  }
  if (Math.abs(dx) <= 64) {
    return "Attack";
  }
  return world.hillLit ? "Shelter →" : "← Beacon";
}
export function hillGuide(world: WorldState, x: number, credit: boolean) {
  const east = x < hill.center;
  const direction = east ? "Bell →" : "← Bell";
  switch (world.hillPhase) {
    case "gathering":
      return "Moonstone Hill · Gather at the bell · ← Beacon";
    case "falling":
      return "Moonstone Hill · A star falls to the east!";
    case "battle":
      return `Starwarden · ${world.hillHp}/${world.hillMax} HP · ${battleTip(world, x)}${credit ? " · Credited" : ""}`;
    case "saving":
      return "Saving the Chronicle…";
    case "afterglow":
      return credit
        ? "Guardian defeated! ← Claim seal in town"
        : "Guardian defeated! ← Return gate";
    case "retreat":
      return "Moonstone Hill · Guardian retreated · Try again soon";
    default:
      return Math.abs(x - hill.center) <= 26
        ? "Moonstone Hill · Call the Starwarden"
        : `Moonstone Hill · ${direction}`;
  }
}
