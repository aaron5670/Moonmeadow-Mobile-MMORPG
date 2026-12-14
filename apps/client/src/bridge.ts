import type { Inventory } from "@rpg/protocol";
import { DEPTH, forest, spans } from "@rpg/protocol";
import Phaser from "phaser";
import { flash } from "./combat";
import type { Motion } from "./motion";

const start = forest.bridge + 16;
const width = spans * 32;
type Layer = Phaser.GameObjects.Layer;

function creek(scene: Phaser.Scene, layer: Layer) {
  layer.add(scene.add.image(start, DEPTH - 10, "bridge-creek").setOrigin(0));
  for (const x of [start - 3, start + width + 3]) {
    layer.add(scene.add.image(x, DEPTH + 9, "bridge-post").setOrigin(0.5, 1));
    layer.add(
      scene.add
        .image(x, DEPTH - 16, "amber")
        .setAlpha(0.32)
        .setBlendMode("ADD")
    );
  }
}

function boards(scene: Phaser.Scene, layer: Layer) {
  const pieces = Array.from({ length: spans * 4 }, (_, i) => {
    const x = start + i * 8;
    const rail = scene.add.graphics().setPosition(x, DEPTH);
    const y = -11 - Math.abs((i % 4) - 2);
    rail.fillStyle(0x74_3a_50).fillRect(0, y, 8, 2);
    rail.fillStyle(0xff_da_84).fillRect(0, y, 8, 1);
    if (i % 4 === 0) {
      rail.fillStyle(0x42_31_57).fillRect(0, -16, 4, 16);
      rail.fillStyle(0xbb_53_54).fillRect(1, -15, 2, 15);
      rail.fillStyle(0xed_92_50).fillRect(0, -16, 4, 2);
      rail.fillStyle(0x79_ce_99).fillRect(0, -12, 4, 1);
    }
    const deck = scene.add.image(x, DEPTH, "bridge-board").setOrigin(0);
    layer.add([rail, deck]);
    return { rail, deck };
  });
  let built = -1;
  return (count: number, motion: boolean) => {
    if (count === built) {
      return;
    }
    pieces.forEach(({ rail, deck }, i) => {
      const placed = i < count * 4;
      deck.setVisible(placed);
      rail.setVisible(placed);
      if (motion && built >= 0 && placed && i >= built * 4) {
        const delay = (i - built * 4) * 46;
        deck.y = DEPTH - 10;
        rail.setAlpha(0);
        scene.tweens.add({
          targets: deck,
          y: DEPTH,
          ease: "Quad.easeIn",
          delay,
          duration: 135,
          onComplete: () => {
            if (deck.active && i % 4 === 2) {
              layer.add(flash(scene, "blunt-hit", deck.x, DEPTH));
            }
          },
        });
        scene.tweens.add({
          targets: rail,
          alpha: 1,
          delay: delay + 135,
          duration: 95,
        });
      }
    });
    built = count;
  };
}

function timber(scene: Phaser.Scene, layer: Layer) {
  const logs = Array.from({ length: spans }, (_, i) => {
    const beam = scene.add.image(
      forest.logs + (i % 2 ? 3 : -2),
      DEPTH - 3 - i * 6,
      "bridge-beam"
    );
    layer.add(beam);
    return beam;
  });
  const held = scene.add
    .image(0, 0, "bridge-beam")
    .setDepth(2.2)
    .setScale(0.72)
    .setVisible(false);
  layer.once(Phaser.GameObjects.Events.DESTROY, () => held.destroy());
  let previous = -1;
  let lift = 0;
  return (
    view: Motion,
    count: number,
    carry: boolean,
    time: number,
    motion: boolean
  ) => {
    // Private inventory and public bridge patches can arrive one frame apart.
    // Once a log has been taken it must not blink back during a placement.
    const left = Math.max(0, spans - count - Number(carry));
    if (previous < 0 || left < previous) {
      logs.forEach((beam, i) => {
        beam.setVisible(i < left);
      });
      if (carry && previous >= 0 && !held.visible && motion) {
        lift = time;
      }
      previous = left;
    }
    held.setVisible(carry);
    if (!carry) {
      return;
    }
    const t = motion && lift ? Math.min(1, (time - lift) / 240) : 1;
    const source = logs[left];
    if (source) {
      held.setPosition(
        view.x + (source.x - view.x) * (1 - t),
        (view.y - 6) * t + source.y * (1 - t) - Math.sin(t * Math.PI) * 11
      );
    }
  };
}

export function bridge(scene: Phaser.Scene, layer: Layer) {
  creek(scene, layer);
  const build = boards(scene, layer);
  const stock = timber(scene, layer);
  const marker = scene.add.image(0, 0, "bridge-marker").setDepth(3.5);
  layer.once(Phaser.GameObjects.Events.DESTROY, () => marker.destroy());
  return (
    view: Motion,
    count: number,
    bag: Inventory,
    time: number,
    motion: boolean
  ) => {
    build(count, motion);
    const open = count === spans;
    stock(view, count, !open && Boolean(bag.timber), time, motion);
    marker.setVisible(!open);
    const atLogs = Math.abs(view.x - forest.logs) <= 30;
    const target =
      bag.timber || (bag.wood && !atLogs) ? start - 3 : forest.logs;
    const bob = motion ? Math.round(1.5 * Math.sin(time / 240)) : 0;
    marker.setPosition(target, DEPTH - 50 + bob);
  };
}
