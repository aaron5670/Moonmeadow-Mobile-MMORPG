import { randomUUID } from "node:crypto";
import type { Player, WorldState } from "@rpg/protocol";
import {
  atHillBell,
  byBeacon,
  hill,
  MELEE_REACH,
  sheltered,
} from "@rpg/protocol";

import type { Chronicle } from "./chronicle.ts";
import { previewChronicle } from "./chronicle.ts";

type Hero = InstanceType<typeof Player>;
interface Participant {
  account: { id: string } | undefined;
  connected: boolean;
  player: Hero;
}
type Cast = ReadonlyMap<string, Participant>;
type Damage = (player: Hero, elite: boolean, power: number) => void;

// The hill owns the combat clock. Other rooms only observe its current phase.
export interface HillNews {
  chronicle: Chronicle;
  site?: Guardian | undefined;
}
export class Guardian {
  private readonly state: WorldState;
  private start = 0;
  private until = 0;
  private nextWave = 0;
  id = "";
  private readonly accounts = new WeakMap<Hero, string>();
  private readonly helpers = new Set<string>();
  readonly chronicle: Chronicle;
  pending: Promise<void> | undefined;
  private savedAt = 0;
  private retry = 0;
  constructor(state: WorldState, chronicle = previewChronicle()) {
    this.chronicle = chronicle;
    this.state = state;
    this.reset();
  }
  get phase() {
    return this.state.hillPhase;
  }
  private reset() {
    this.helpers.clear();
    this.state.hillLit = false;
    this.id = "";
    this.state.hillPhase = "quiet";
    this.state.hillHp = 0;
    this.state.hillMax = 0;
    this.state.hillWave = "";
  }
  ring(hero: Hero, now: number) {
    if (this.phase !== "quiet" || !atHillBell(hero) || hero.swing || !hero.hp) {
      return false;
    }
    this.id = randomUUID();
    this.start = now;
    this.state.hillPhase = "gathering";
    return true;
  }
  private finish(now: number, phase: "afterglow" | "retreat") {
    this.state.hillHp = 0;
    this.state.hillWave = "";
    this.state.hillLit = false;
    this.state.hillPhase = phase;
    this.until = now + 10_000;
  }
  credited(id: string) {
    return this.helpers.has(id);
  }
  light(hero: Hero) {
    const id = this.accounts.get(hero);
    if (
      !id ||
      this.phase !== "battle" ||
      this.state.hillLit ||
      hero.swing ||
      !hero.hp ||
      !byBeacon(hero)
    ) {
      return false;
    }
    this.helpers.add(id);
    this.state.hillLit = true;
    return true;
  }
  private settle(now: number) {
    this.retry = now + 2000;
    this.pending = this.chronicle
      .finish(this.id, [...this.helpers], this.savedAt)
      .then(() => {
        this.finish(now, "afterglow");
      })
      .catch(() => {
        // Keep the outcome private until an idempotent retry confirms the write.
      })
      .finally(() => {
        this.pending = undefined;
      });
  }
  hit(hero: Hero, power: number, now: number) {
    const dx = hill.guardian - hero.x;
    if (
      this.phase !== "battle" ||
      !hero.hp ||
      !hero.grounded ||
      hero.y !== hill.ground ||
      !hero.swing ||
      hero.swing * dx < 0 ||
      Math.abs(dx) > MELEE_REACH
    ) {
      return;
    }
    const helper = this.accounts.get(hero);
    if (helper) {
      this.helpers.add(helper);
    }
    hero.impactX = hill.guardian;
    hero.impactY = hill.ground;
    this.state.hillHp = Math.max(0, this.state.hillHp - power);
    if (!this.state.hillHp) {
      this.state.hillPhase = "saving";
      this.state.hillWave = "";
      this.state.hillLit = false;
      this.savedAt = Math.floor(Date.now() / 1000);
      this.settle(now);
    }
  }
  private count(cast: Cast) {
    let living = 0,
      connected = 0;
    for (const { player, connected: online, account } of cast.values()) {
      if (online) {
        if (account) {
          this.accounts.set(player, account.id);
        }
        connected += 1;
        if (player.hp) {
          living += 1;
        }
      }
    }
    return { living, connected };
  }
  step(now: number, cast: Cast, damage: Damage) {
    if (this.phase === "quiet") {
      return;
    }
    if (this.phase === "saving") {
      if (!this.pending && now >= this.retry) {
        this.settle(now);
      }
      return;
    }
    const { living, connected } = this.count(cast);
    if (!connected) {
      this.reset();
      return;
    }
    if (this.phase === "retreat" || this.phase === "afterglow") {
      if (now >= this.until) {
        this.reset();
      }
      return;
    }
    const elapsed = now - this.start;
    if (!living || elapsed >= 126_000) {
      this.finish(now, "retreat");
      return;
    }
    if (elapsed < 6000) {
      if (elapsed >= 4000) {
        this.state.hillPhase = "falling";
      }
      return;
    }
    if (this.phase !== "battle") {
      this.state.hillPhase = "battle";
      this.state.hillMax = 14 + 6 * (Math.min(hill.seats, living) - 1);
      this.state.hillHp = this.state.hillMax;
      this.nextWave = now + 4000;
    }
    this.wave(now, cast, damage);
  }
  private wave(now: number, cast: Cast, damage: Damage) {
    if (now >= this.nextWave) {
      this.nextWave = now + 4000;
      this.state.hillWave = "strike";
      for (const { player, connected } of cast.values()) {
        if (
          connected &&
          player.hp &&
          player.grounded &&
          !(this.state.hillLit && sheltered(player.x)) &&
          Math.abs(player.x - hill.guardian) <= hill.radius
        ) {
          damage(player, false, 28);
        }
      }
      this.state.hillLit = false;
      return;
    }
    const remaining = this.nextWave - now;
    this.state.hillWave =
      remaining > 3700 && this.state.hillWave === "strike"
        ? "strike"
        : warning(remaining);
  }
}
function warning(remaining: number) {
  if (remaining <= 450) {
    return "jump";
  }
  return remaining <= 1100 ? "warning" : "";
}
