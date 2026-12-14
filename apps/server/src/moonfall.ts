import { isDeepStrictEqual } from "node:util";
import type { Inventory, MoonIntent, MoonState, Player } from "@rpg/protocol";
import {
  beside,
  DEPTH,
  forest,
  inForest,
  keeperHp,
  MELEE_REACH,
  quietMoon,
  spans,
} from "@rpg/protocol";
import type { Writer } from "./harvest-storage.ts";
import type { Store } from "./storage.ts";

type Hero = InstanceType<typeof Player>;
interface Traveler {
  account: Writer | undefined;
  inventory: Inventory;
  player: Hero;
}
function salvage(bag: Inventory, bridge: number) {
  if (bridge >= spans) {
    return "The bridge is already complete.";
  }
  if (bag.timber) {
    return "Carry the beam to the bridge.";
  }
  bag.timber = 1;
  return "Beam picked up!";
}
function spend(
  bag: Inventory,
  key: "timber" | "wood" | "shards",
  quantity = 1
) {
  const left = (bag[key] ?? 0) - quantity;
  if (left > 0) {
    bag[key] = left;
  } else {
    delete bag[key];
  }
}
function build(bag: Inventory, bridge: number) {
  if (bridge >= spans) {
    return "The bridge is already complete.";
  }
  if (bag.timber) {
    spend(bag, "timber");
  } else if (bag.wood) {
    spend(bag, "wood");
  } else {
    return "Bring wood or salvage a beam to the west.";
  }
  bag.built = (bag.built ?? 0) + 1;
  return bridge + 1 === spans
    ? "Bridge complete! Cross to the falls."
    : "Section built!";
}
function investigate(bag: Inventory) {
  if (bag.bond !== 2 || bag.echo) {
    return "Let Lumi show you the hidden Echo.";
  }
  bag.echo = 1;
  bag.bond = 3;
  bag.shards = (bag.shards ?? 0) + 1;
  return "Echo found · Moonstone unlocked · Read your journal.";
}
function prize(bag: Inventory, time: number) {
  if ((bag.lastStar ?? 0) >= time) {
    return "Already collected this Moonfall.";
  }
  bag.lastStar = time;
  bag.mantle = 1;
  bag.gold = (bag.gold ?? 0) + 15;
  bag.shards = (bag.shards ?? 0) + 1;
  return "Starbloom unlocked · Starwarden mantle · 15 gold · 1 moon shard";
}
function craft(bag: Inventory) {
  if (bag.starlight || !bag.shards || bag.shards < 2) {
    return "Bring two moon shards to make a Starlight lamp.";
  }
  spend(bag, "shards", 2);
  bag.starlight = 1;
  return "Starlight lamp unlocked for your cottage!";
}
const sites = {
  feed: forest.berries,
  salvage: forest.logs,
  build: forest.bridge,
  play: forest.falls,
  echo: forest.ledge,
  ring: forest.bell,
  claim: forest.star,
  craft: forest.bell,
};
function change(
  bag: Inventory,
  action: MoonIntent,
  bridge: number,
  time: number
) {
  switch (action) {
    case "feed":
      if (bag.bond) {
        return "Lumi is full.";
      }
      bag.bond = 1;
      return "Lumi trusts you. Play together at the waterfall.";
    case "play":
      if (bag.bond !== 1) {
        return "Share berries with Lumi at the trailhead first.";
      }
      bag.bond = 2;
      return "Lumi senses an Echo! Jump onto the high ledge east.";
    case "salvage":
      return salvage(bag, bridge);
    case "build":
      return build(bag, bridge);
    case "echo":
      return investigate(bag);
    case "claim":
      return prize(bag, time);
    case "craft":
      return craft(bag);
    default:
      return "Unknown trail action.";
  }
}

// One encounter per traveler. Server epoch seconds keep the same deadlines
// across short reconnects and homestead transfers.
export class Moonfall {
  private readonly store: Store | undefined;
  private current = quietMoon;
  private lastWave = 0;
  private started = 0;
  private cleared = 0;
  private hp = 0;
  constructor(store?: Store) {
    this.store = store;
  }
  private phase(now: number) {
    if (this.started === 0) {
      return "quiet";
    }
    if (this.cleared > 0) {
      return now < this.cleared + 180 ? "afterglow" : "quiet";
    }
    if (now < this.started + 4) {
      return "falling";
    }
    return now < this.started + 124 ? "battle" : "quiet";
  }
  private warning(now: number) {
    const beat = (now - this.started - 4) % 5;
    if (beat >= 3.55 && beat < 4) {
      return "jump";
    }
    if (beat >= 4 && beat < 4.4) {
      return "strike";
    }
    return "";
  }
  // Reuse a snapshot until a visible change needs sending to this client.
  view(now: number): MoonState {
    const phase = this.phase(now);
    const keeper = phase === "battle" ? this.hp : 0;
    const wave = phase === "battle" ? this.warning(now) : "";
    const prev = this.current;
    if (
      prev.phase !== phase ||
      prev.keeper !== keeper ||
      prev.wave !== wave ||
      prev.starTime !== this.started
    ) {
      this.current = { phase, keeper, wave, starTime: this.started };
    }
    return this.current;
  }
  shockwave(hero: Hero, now: number) {
    const second = Math.floor(now);
    if (this.lastWave === second || this.view(now).wave !== "strike") {
      return false;
    }
    this.lastWave = second;
    return (
      inForest(hero) &&
      hero.grounded &&
      Math.abs(hero.x - forest.guardian) <= 84
    );
  }
  limit({ player: hero, inventory }: Traveler, now: number) {
    if (!inForest(hero)) {
      return;
    }
    if ((inventory.built ?? 0) < spans) {
      hero.x = Math.min(hero.x, forest.bridge + 16);
    } else if (this.phase(now) === "battle" && hero.x < forest.guardian) {
      hero.x = Math.min(hero.x, forest.guardian - 20);
    }
  }
  hit(hero: Hero, power: number, now: number) {
    if (
      this.phase(now) !== "battle" ||
      !hero.grounded ||
      !hero.hp ||
      !hero.swing ||
      hero.y !== DEPTH ||
      Math.abs(hero.x - forest.guardian) > MELEE_REACH ||
      (forest.guardian - hero.x) * hero.swing < 0
    ) {
      return;
    }
    hero.impactX = forest.guardian;
    hero.impactY = DEPTH;
    this.hp = Math.max(0, this.hp - power);
    if (this.hp === 0) {
      this.cleared = now;
    }
  }
  async act(actor: Traveler, action: MoonIntent, now: number) {
    const { player, inventory } = actor;
    if (!(player.hp && player.grounded) || player.swing) {
      return "Land and finish your attack first.";
    }
    if (
      !beside(player, sites[action], action === "echo" ? DEPTH - 32 : DEPTH)
    ) {
      return action === "ring"
        ? "Move closer to the bell."
        : "Move closer to the trail marker.";
    }
    const bridge = inventory.built ?? 0;
    if (sites[action] > forest.bridge && bridge < spans) {
      return "Finish the bridge first.";
    }
    const phase = this.phase(now);
    if (action === "ring") {
      if (phase !== "quiet") {
        return "A Moonfall is already underway.";
      }
      this.started = now;
      this.cleared = 0;
      this.hp = keeperHp;
      return "The bell calls a falling star!";
    }
    if (action === "claim" && phase !== "afterglow") {
      return "Defeat the Starwarden first.";
    }
    const bag = { ...inventory };
    const message = change(bag, action, bridge, this.started);
    if (isDeepStrictEqual(bag, inventory)) {
      return message;
    }
    return await this.commit(actor, bag, message);
  }
  private async commit(actor: Traveler, bag: Inventory, message: string) {
    const { account, inventory } = actor;
    if (
      this.store &&
      !(
        account && (await this.store.workshop.save(account, inventory, { bag }))
      )
    ) {
      return "Could not save your discovery. Reconnect and try again.";
    }
    actor.inventory = bag;
    return message;
  }
}
