import type { Player } from "@rpg/protocol";
import { CONTACT_MS, DEPTH, MOONSTEP_MS, ROOMS } from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";
import type { Motion } from "./motion";

type Hero = InstanceType<typeof Player>;
// Atlas column, planted body offset, hand position relative to feet and gear angle.
const guard = { frame: 0, lean: 0, hand: 6, lift: 6, angle: -12 };
const coil = { frame: 12, lean: -2, hand: -6, lift: 5, angle: -93 };
const dash = { frame: 13, lean: 0, hand: 5, lift: 5, angle: -138 };
const reach = { frame: 14, lean: 3, hand: 10, lift: 8, angle: 43 };
const high = { frame: 15, lean: 1, hand: 5, lift: 13, angle: -38 };
const low = { frame: 16, lean: 2, hand: 9, lift: 5, angle: 59 };
const trails = {
  oak: "sword-slash",
  lunar: "double-slash",
  thorn: "thrust",
} as const;

function pose(weapon: string, sinceContact: number, stepping: boolean) {
  if (sinceContact < -60) {
    return stepping && sinceContact >= -150 ? dash : coil;
  }
  if (sinceContact > 190) {
    return guard;
  }
  if (weapon === "oak" || weapon === "lunar") {
    return sinceContact < -10 || (weapon === "lunar" && sinceContact > 85)
      ? high
      : low;
  }
  return reach;
}

export class Strike {
  private id = -1;
  private started = 0;
  private phase: "ready" | "released" | "confirmed" = "ready";
  private trail: Phaser.GameObjects.Sprite | undefined;
  private readonly echoes: Phaser.GameObjects.Image[] = [];
  private readonly scene: Phaser.Scene;
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }
  private echo(hero: Hero, time: number) {
    const distance = hero.x - hero.dashFrom;
    if (this.echoes.length === 0 && Math.abs(distance) >= 3) {
      for (let i = 0; i < 2; i += 1) {
        this.echoes.push(
          this.scene.add
            .image(0, 0, "moon-echo")
            .setOrigin(0.5, 1)
            .setDepth(0.96)
            .setVisible(false)
        );
      }
    }
    let i = 0;
    for (const image of this.echoes) {
      if (time < 0 && Math.abs(distance) >= (i + 1) * 3) {
        image
          .setVisible(true)
          .setFlipX(hero.swing < 0)
          .setPosition(hero.dashFrom + Math.round(distance * i * 0.5), hero.y);
      }
      image.setAlpha((i ? 0.8 : 0.48) * Math.min(1, (115 - time) / 160));
      i += 1;
    }
  }
  private release(hero: Hero, point: Motion) {
    const { weapon } = hero;
    const key =
      weapon === "oak" || weapon === "lunar" || weapon === "thorn"
        ? trails[weapon]
        : "palm-gust";
    const wing = hero.y === DEPTH && hero.x < ROOMS[0].x;
    const lift = wing && key === "palm-gust" ? 5 : 0;
    this.trail = flash(
      this.scene,
      key,
      point.x + 3 * hero.swing,
      point.y - lift,
      hero.swing < 0
    );
    this.phase = "released";
  }
  private impact(hero: Hero) {
    // Aim at the airborne silhouette, even if a fatal hit advanced the room.
    const wing = hero.impactY === DEPTH && hero.impactX === ROOMS[0].x;
    const y = hero.impactY - (wing ? 9 : 0);
    flash(
      this.scene,
      hero.dashFrom ? "moon-halo" : "hit-spark",
      hero.impactX,
      y,
      hero.swing < 0
    );
    this.phase = "confirmed";
  }
  private observe(hero: Hero, now: number) {
    if (this.id !== hero.attackId) {
      // A late observer starts from the current state without replaying a hit.
      const joining = this.id < 0;
      this.id = hero.attackId;
      this.trail = undefined;
      this.phase = "ready";
      if (joining) {
        this.phase = hero.impactX ? "confirmed" : "released";
      }
      this.started = joining ? now - MOONSTEP_MS : now;
    }
  }
  sync(hero: Hero, point: Motion) {
    const { now } = this.scene.time;
    this.observe(hero, now);
    if (!(hero.swing && hero.grounded && hero.hp)) {
      if (hero.impactX && this.phase !== "confirmed") {
        this.impact(hero);
      }
      this.hide();
      return guard;
    }
    const stepping = hero.dashFrom > 0;
    const time = now - this.started - (stepping ? MOONSTEP_MS : CONTACT_MS);
    if (stepping && time < 115) {
      this.echo(hero, time);
    } else {
      this.hide();
    }
    if (this.phase === "ready" && (time >= -60 || hero.impactX)) {
      this.release(hero, point);
    }
    // Keep the ribbon on the hand if the final movement patch arrives late.
    if (stepping && this.phase === "released" && this.trail?.active) {
      this.trail.x = point.x + 3 * hero.swing;
    }
    if (hero.impactX && this.phase !== "confirmed") {
      this.impact(hero);
    }
    return pose(hero.weapon, time, stepping);
  }
  private hide() {
    for (const image of this.echoes) {
      image.setVisible(false);
    }
  }
  reset() {
    this.id = -1;
    this.hide();
  }
  destroy() {
    for (const image of this.echoes) {
      image.destroy();
    }
  }
}
