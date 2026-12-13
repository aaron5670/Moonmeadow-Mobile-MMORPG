import type { WorldState } from "@rpg/protocol";
import { DAY_MS, FLOOR } from "@rpg/protocol";
import type Phaser from "phaser";
import { glow, paint, pixel } from "./scenery";

type Image = Phaser.GameObjects.Image;
interface Source {
  core: Image;
  ember: Image | undefined;
  halo: Image;
  image: Image;
  kind: string;
}

function lights(scene: Phaser.Scene) {
  const active = new Set<Source>();
  for (const [name, color] of [
    ["amber", "#ff9c3d"],
    ["mint", "#71ffd5"],
    ["spark", "#ffed99"],
  ] as const) {
    paint(scene, name, 128, 128, (ctx) => glow(ctx, 64, 64, 64, color));
  }
  paint(scene, "dust", 8, 8, (ctx) => {
    glow(ctx, 4, 4, 4, "#fff392");
    pixel(ctx, "#fff7ab", 3, 3, 2, 2);
  });
  const shade = scene.add.rectangle(0, 0, 432, 376, 0x15_14_44).setDepth(-0.1);
  function add(image: Image, kind: string) {
    const x = image.x + (kind === "L" ? 8 : 0);
    const y = image.y - (kind === "L" ? 22 : 8);
    const halo = scene.add
      .image(x, y, kind === "lantern" ? "mint" : "amber")
      .setDepth(0.5)
      .setBlendMode("ADD");
    const core = scene.add
      .image(x, y, "spark")
      .setDepth(2.7)
      .setBlendMode("ADD");
    const ember =
      kind === "fire" ? scene.add.image(x, y, "dust").setDepth(2.7) : undefined;
    const source = { image, kind, halo, core, ember };
    active.add(source);
    image.once("destroy", () => {
      active.delete(source);
      halo.destroy();
      core.destroy();
      ember?.destroy();
    });
  }
  function update(x: number, y: number, time: number, brightness: number) {
    const dark = Math.max(1 - brightness, Math.min(1, (y - FLOOR) / 80));
    shade.setPosition(x, y).setAlpha(0.26 * dark);
    for (const { image, kind, halo, core, ember } of active) {
      const offset = time + image.x * 13;
      const fire = kind === "fire";
      const wave = fire
        ? Math.sin(offset * 0.023) * 0.6 + Math.sin(offset * 0.053) * 0.4
        : Math.sin(offset * 0.003);
      const power = 1 + wave * (fire ? 0.17 : 0.09);
      halo
        .setScale(power * (fire ? 1 : 0.85))
        .setAlpha((0.11 + dark * 0.27) * power);
      core.setScale(0.14 * power).setAlpha(0.28 * power);
      if (ember) {
        const rise = (offset % 1100) / 1100;
        ember
          .setPosition(
            image.x + Math.round(Math.sin(rise * 8) * 3),
            image.y - 10 - Math.round(18 * rise)
          )
          .setAlpha(1 - rise);
        image.setScale(1, 1 + Math.round(wave * 2) / 16);
      } else {
        core.setY(halo.y + Math.round(wave));
        core.setAlpha(0.32 + wave * 0.24);
      }
    }
  }
  return { add, update };
}

export function livingWorld(scene: Phaser.Scene) {
  const sources = lights(scene);
  const visitors: Image[] = [];
  const motes = Array.from({ length: 42 }, (_, i) =>
    scene.add
      .image(0, 0, "dust")
      .setDepth(i % 3 ? 0.3 : 2.8)
      .setScale(i % 2 ? 0.5 : 1)
  );
  let lastTick = -1;
  let received = 0;
  let seconds = 0;
  let phase = 0;
  let brightness = 0;
  function clock(tick: number, time: number) {
    if (tick !== lastTick) {
      lastTick = tick;
      received = time;
    }
    seconds = tick / 10 + Math.min(0.1, (time - received) / 1000);
    phase = (seconds * 1000) / DAY_MS;
    brightness = Math.max(
      0,
      Math.min(1, 0.5 - Math.cos(phase * Math.PI * 2) * 2)
    );
  }
  function wildlife(world: WorldState, x: number, y: number) {
    let used = 0;
    for (const home of world.habitats.values()) {
      if (Math.abs(home.x - x) > 275 || Math.abs(home.y - y) > 240) {
        continue;
      }
      let image = visitors[used];
      if (!image) {
        image = scene.add.image(0, 0, "life").setOrigin(0.5, 1).setDepth(0.2);
        visitors.push(image);
      }
      used += 1;
      const beat = seconds + home.x;
      const walk = (beat * Math.PI) / 6;
      const hop = Math.max(0, Math.sin(beat * Math.PI * 2));
      const height = home.rabbit ? hop * 7 : 31 + Math.sin(beat * 2) * 7;
      image
        .setVisible(true)
        .setFrame(home.rabbit ? 2 : 3)
        .setPosition(
          Math.round(home.x + home.span * Math.sin(walk)),
          Math.round(home.y - height)
        )
        .setFlipX(Math.cos(walk) < 0)
        .setScale(home.rabbit ? 1 : 0.65 + 0.35 * Math.cos(beat * 19), 1);
    }
    for (let i = used; i < visitors.length; i += 1) {
      visitors[i]?.setVisible(false);
    }
  }
  function update(world: WorldState, x: number, y: number, time: number) {
    sources.update(x, y, time, brightness);
    wildlife(world, x, y);
    const camera = scene.cameras.main;
    const halfWidth = camera.width / (2 * camera.zoom) + 3;
    const halfHeight = camera.height / (2 * camera.zoom) + 3;
    for (let i = 0; i < motes.length; i += 1) {
      const mote = motes[i];
      if (!mote) {
        continue;
      }
      const firefly = i % 2 === 0;
      const baseY = FLOOR - ((i * 47) % 144) - 9;
      if (
        Math.abs(y - baseY) > halfHeight + 7 ||
        (firefly && brightness === 1)
      ) {
        mote.setVisible(false);
        continue;
      }
      const angle = seconds * (firefly ? 1.4 : 0.6) + i * 2.7;
      const px =
        x + ((i * 137 + Math.sin(angle) * 9 - (x % 460) + 920) % 460) - 230;
      if (Math.abs(px - x) > halfWidth) {
        mote.setVisible(false);
        continue;
      }
      const py = baseY + Math.cos(angle * 0.7) * 7;
      const pulse = 0.55 + 0.45 * Math.sin(angle * 1.7);
      mote
        .setVisible(true)
        .setPosition(Math.round(px), Math.round(py))
        .setAlpha(pulse * (firefly ? 1 - brightness : 0.55));
    }
  }
  return {
    add: sources.add,
    clock,
    update,
    get phase() {
      return phase;
    },
    get brightness() {
      return brightness;
    },
  };
}
