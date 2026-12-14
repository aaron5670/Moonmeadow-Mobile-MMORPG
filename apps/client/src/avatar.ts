import type { Appearance, Player } from "@rpg/protocol";
import { FRAMES, forest, inForest, levelOf } from "@rpg/protocol";
import Phaser from "phaser";
import { flash } from "./combat";
import { Motion } from "./motion";
import { Strike } from "./strike";

// Keep row offsets in sync with art/adventurers.px.js.
export function rows(look: Appearance, target: number[] = []) {
  target[0] = look.skin;
  target[1] = 19 + look.outfit * 5 + look.fabric;
  target[2] = 4 + look.hair * 5 + look.hairColor;
  target[3] = 34 + look.scarf;
  return target;
}

export interface Nameplate {
  width: number;
  x: number;
  y: number;
}
type MovementPose = Pick<
  InstanceType<typeof Player>,
  "left" | "frame" | "foxX" | "foxY" | "foxRest"
>;
export class Avatar {
  readonly motion = new Motion();
  private readonly petMotion: Motion | undefined;
  private readonly sword: Phaser.GameObjects.Image;
  private readonly vest: Phaser.GameObjects.Image;
  private readonly fox: Phaser.GameObjects.Image;
  private readonly heart: Phaser.GameObjects.Image;
  private readonly layers: Phaser.GameObjects.Image[];
  private readonly label: Phaser.GameObjects.Text;
  private readonly offsets: number[] = [];
  private readonly frames: number[] = [];
  private visible = true;
  private hp = -1;
  private readonly strike: Strike;
  private readonly bounds: Nameplate = { x: 0, y: 0, width: 0 };
  private readonly nameColor: string;
  constructor(scene: Phaser.Scene, local: boolean, pet: () => void) {
    this.petMotion = local ? undefined : new Motion();
    this.strike = new Strike(scene);
    this.nameColor = local ? "#91ffdc" : "#fff1c8";
    const depth = local ? 2.1 : 1.1;
    this.sword = scene.add
      .image(0, 0, "gear", 0)
      .setDepth(depth)
      .setVisible(false);
    this.vest = scene.add
      .image(0, 0, "gear", 2)
      .setDepth(depth)
      .setScale(0.55)
      .setVisible(false);
    this.fox = scene.add
      .image(0, 0, "life", 0)
      .setOrigin(0.5, 1)
      .setDepth(local ? 0.9 : 0.6);
    this.heart = scene.add
      .image(0, 0, "life", 4)
      .setOrigin(0.5, 1)
      .setDepth(2.9)
      .setVisible(false);
    if (local) {
      this.fox
        .setInteractive(
          new Phaser.Geom.Rectangle(0, -6, 24, 24),
          Phaser.Geom.Rectangle.Contains
        )
        .on(Phaser.Input.Events.POINTER_DOWN, pet);
    }
    this.layers = Array.from({ length: 4 }, () =>
      scene.add
        .image(0, 0, "adventurers")
        .setOrigin(0.5, 1)
        .setDepth(local ? 2 : 1)
    );
    this.label = scene.add
      .text(0, 0, "", {
        fontFamily: "monospace",
        fontSize: "12px",
        fontStyle: "bold",
        color: this.nameColor,
        backgroundColor: "#19172dee",
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(local ? 4 : 3);
  }
  private fight(player: InstanceType<typeof Player>) {
    const { scene } = this.fox;
    if (this.hp >= 0 && this.hp !== player.hp) {
      flash(
        scene,
        this.hp > player.hp ? "hit-spark" : "heal",
        this.motion.x,
        this.motion.y
      );
    }
    this.hp = player.hp;
    return this.strike.sync(player, this.motion);
  }
  private equipment(
    player: InstanceType<typeof Player>,
    pose: ReturnType<Strike["sync"]>,
    left: boolean
  ) {
    const dir = left ? -1 : 1;
    const basic = player.armor === "scale" ? 3 : 2;
    const armor = player.armor === "mantle" ? 7 : basic;
    const sword = player.weapon === "lunar" ? 1 : 0;
    this.vest
      .setVisible(Boolean(player.armor && player.hp))
      .setFrame(player.armor === "shell" ? 5 : armor)
      .setPosition(this.motion.x + pose.lean * player.swing, this.motion.y - 6);
    this.sword
      .setVisible(Boolean(player.weapon && player.hp))
      .setFrame(player.weapon === "thorn" ? 6 : sword)
      .setFlipX(left)
      .setOrigin(left ? 0.78 : 0.22, 0.72)
      .setPosition(
        this.motion.x + dir * (pose.lean + pose.hand),
        this.motion.y - pose.lift
      )
      .setAngle(dir * pose.angle);
  }
  record(player: InstanceType<typeof Player>, stamp: number) {
    this.motion.push(player.x, player.y, stamp);
    this.petMotion?.push(player.foxX, player.foxY, stamp);
  }
  private companion(
    player: InstanceType<typeof Player>,
    playTime: number,
    movement: MovementPose
  ) {
    const pet = this.petMotion?.sample(playTime, !player.foxRest);
    const x = pet?.x ?? movement.foxX;
    const y = pet?.y ?? movement.foxY;
    const rest = movement.foxRest && !player.happy;
    const wave = Math.sin(this.fox.scene.time.now * 0.016);
    const lift = player.happy ? Math.abs(wave) * 6 : Math.max(0, wave) * 2;
    this.fox
      .setFrame(rest ? 1 : 0)
      .setFlipX(x > this.motion.x)
      .setPosition(x, y - (rest ? 0 : Math.round(lift)));
    this.heart.setVisible(player.happy).setPosition(x, y - 18);
  }
  sync(
    player: InstanceType<typeof Player>,
    camera: Phaser.Cameras.Scene2D.Camera,
    placed: Nameplate[],
    playTime: number,
    movement: MovementPose = player
  ) {
    this.companion(player, playTime, movement);
    const inView =
      Math.abs(this.motion.x - camera.midPoint.x) <
        camera.width / (2 * camera.zoom) + 14 &&
      Math.abs(this.motion.y - camera.midPoint.y) <
        camera.height / (2 * camera.zoom) + 24;
    if (this.visible !== inView) {
      this.visible = inView;
      for (const image of this.layers) {
        image.setVisible(inView);
      }
      if (!inView) {
        this.strike.reset();
        this.hp = -1;
        this.sword.setVisible(false);
        this.vest.setVisible(false);
        this.label.setVisible(false);
      }
    }
    if (!inView) {
      return;
    }
    const pose = this.fight(player);
    const left = player.swing ? player.swing < 0 : movement.left;
    this.equipment(player, pose, left);
    rows(player, this.offsets);
    let index = 0;
    for (const image of this.layers) {
      const frame =
        (this.offsets[index] ?? 0) * FRAMES + (pose.frame || movement.frame);
      if (frame !== this.frames[index]) {
        image.setFrame(frame);
        this.frames[index] = frame;
      }
      image
        .setPosition(this.motion.x + pose.lean * player.swing, this.motion.y)
        .setFlipX(left)
        .setScale(1, player.hp === 0 ? 0.3 : 1)
        .setAlpha(player.hp ? 1 : 0.5);
      index += 1;
    }
    this.nameplate(player);
    this.place(this.motion.x, this.motion.y, camera.zoom, placed);
  }
  private nameplate(player: InstanceType<typeof Player>) {
    const label = `${player.laureate ? "★ " : ""}${player.name} · L${levelOf(player.xp)}`;
    if (this.label.text !== label) {
      this.label
        .setText(label)
        .setColor(player.laureate ? "#ffdb79" : this.nameColor);
    }
  }
  private place(x: number, y: number, zoom: number, placed: Nameplate[]) {
    const { bounds } = this;
    bounds.x = x;
    bounds.width = this.label.width / zoom;
    const nearGuardian =
      inForest({ x, y }) && Math.abs(x - forest.guardian) <= 45;
    bounds.y = y - (nearGuardian ? 44 : 22);
    const height = 21 / zoom;
    for (let lane = 0; lane < 6; lane += 1) {
      if (
        !placed.some(
          (other) =>
            Math.abs(other.x - x) < (other.width + bounds.width) / 2 + 2 &&
            Math.abs(other.y - bounds.y) < height - 0.1
        )
      ) {
        this.label
          .setVisible(true)
          .setScale(1 / zoom)
          .setPosition(x, bounds.y);
        placed.push(bounds);
        return;
      }
      bounds.y -= height;
    }
    this.label.setVisible(false);
  }
  destroy() {
    this.strike.destroy();
    this.sword.destroy();
    this.vest.destroy();
    this.fox.destroy();
    this.heart.destroy();
    for (const image of this.layers) {
      image.destroy();
    }
    this.label.destroy();
  }
}
