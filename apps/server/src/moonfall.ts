import { isDeepStrictEqual } from "node:util";
import type { Inventory, MoonIntent, Player, WorldState } from "@rpg/protocol";
import {
  beside,
  DEPTH,
  forest,
  inForest,
  keeperHp,
  MELEE_REACH,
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
  return "Cedar beam recovered. Carry it east.";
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
    : "Span secured. The fallen cedar has more beams.";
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

// One director for all meadow and home rooms on this server. Seconds are
// server epoch time, so empty rooms need no timers and late joins catch up.
export class Moonfall {
  private readonly store: Store | undefined;
  private building = false;
  private bridge: number;
  private started = 0;
  private cleared = 0;
  private hp = 0;
  constructor(store?: Store) {
    this.store = store;
    this.bridge = store?.level.bridge ?? 0;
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
  sync(state: WorldState, now: number) {
    state.bridge = this.bridge;
    state.phase = this.phase(now);
    state.starTime = this.started;
    state.keeper = state.phase === "battle" ? this.hp : 0;
    state.wave = "";
    if (state.keeper) {
      const beat = (now - this.started - 4) % 5;
      if (beat >= 3.55 && beat < 4) {
        state.wave = "jump";
      }
      if (beat >= 4 && beat < 4.4) {
        state.wave = "strike";
      }
    }
  }
  limit(hero: Hero, now: number) {
    if (!inForest(hero)) {
      return;
    }
    if (this.bridge < spans) {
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
    if (sites[action] > forest.bridge && this.bridge < spans) {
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
    if (action === "build" && this.building) {
      return "Someone is securing a beam. Try again.";
    }
    const bag = { ...inventory };
    const message = change(bag, action, this.bridge, this.started);
    if (isDeepStrictEqual(bag, inventory)) {
      return message;
    }
    return await this.commit(actor, bag, message, action === "build");
  }
  private async commit(
    actor: Traveler,
    bag: Inventory,
    message: string,
    adding: boolean
  ) {
    const { account, inventory } = actor;
    if (adding) {
      this.building = true;
    }
    try {
      const next = adding ? { bag, bridge: this.bridge } : { bag };
      if (
        this.store &&
        !(account && (await this.store.workshop.save(account, inventory, next)))
      ) {
        return "Could not save your discovery. Reconnect and try again.";
      }
      if (adding) {
        this.bridge += 1;
      }
      actor.inventory = bag;
      return message;
    } finally {
      if (adding) {
        this.building = false;
      }
    }
  }
}
