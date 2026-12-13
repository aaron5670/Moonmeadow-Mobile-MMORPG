import { randomUUID } from "node:crypto";
import type { Inventory, Material } from "@rpg/protocol";
import { COLUMNS, inGatheringRange, materialAt, TILE } from "@rpg/protocol";
import type { Harvest, HarvestStore } from "./harvest-storage.ts";

const regrowth = { crystal: 24_000, stone: 18_000, wood: 15_000, fiber: 6000 };

interface Gatherer {
  account: { id: string; writer: string } | undefined;
  inventory: Inventory;
}

export function gathering(
  props: string,
  store?: HarvestStore,
  initial: Harvest[] = []
) {
  const harvested = new Map(initial.map((entry) => [entry.node, entry]));
  const pending = new Set<number>();
  let revision = 0;
  let nextExpiry = 0;

  function set(node: number, entry: Harvest | undefined) {
    if (entry && entry.ready > Date.now()) {
      harvested.set(node, entry);
      nextExpiry = Math.min(nextExpiry, entry.ready);
    } else {
      harvested.delete(node);
    }
    revision += 1;
  }

  function expire(now: number) {
    if (now >= nextExpiry) {
      nextExpiry = Number.POSITIVE_INFINITY;
      for (const [node, entry] of harvested) {
        if (entry.ready <= now) {
          set(node, undefined);
        } else {
          nextExpiry = Math.min(nextExpiry, entry.ready);
        }
      }
    }
  }
  async function create(
    { account }: Gatherer,
    node: number,
    item: Material,
    now: number
  ) {
    const drop = randomUUID();
    const ready = now + regrowth[item];
    if (
      !store ||
      (account && (await store.harvest(account, node, drop, ready, now)))
    ) {
      set(node, { node, drop, ready });
    }
  }
  async function collect(
    { account, inventory }: Gatherer,
    active: Harvest,
    drop: string,
    item: Material,
    now: number
  ) {
    const bonus =
      (item === "wood" && inventory.axe) ||
      (item === "fiber" && inventory.basket);
    const amount = bonus ? 2 : 1;
    const quantity = store
      ? account &&
        (await store.collect(account, active.node, drop, now, item, amount))
      : (inventory[item] ?? 0) + amount;
    if (quantity) {
      inventory[item] = quantity;
      set(active.node, { ...active, drop: null });
    }
  }
  return {
    sync(now: number, last: number, state: Map<string, string>) {
      expire(now);
      if (revision !== last) {
        for (const key of state.keys()) {
          if (!harvested.has(Number(key))) {
            state.delete(key);
          }
        }
        for (const [node, entry] of harvested) {
          const key = String(node);
          const drop = entry.drop ?? "";
          if (state.get(key) !== drop) {
            state.set(key, drop);
          }
        }
      }
      return revision;
    },
    target(node: number, player: { x: number; y: number; grounded: boolean }) {
      const column = node % COLUMNS;
      const prop = props.charAt(node);
      const item = materialAt(prop, column);
      const x = (column + 0.5) * TILE;
      const y = (Math.floor(node / COLUMNS) + Number(prop === "G")) * TILE;
      return item && inGatheringRange(player, x, y) ? item : undefined;
    },
    async act(
      actor: Gatherer,
      node: number,
      drop: string | null,
      item: Material
    ) {
      const now = Date.now();
      expire(now);
      const active = harvested.get(node);
      if (
        pending.has(node) ||
        (drop === null ? active : active?.drop !== drop)
      ) {
        return;
      }
      pending.add(node);
      const { account, inventory } = actor;
      try {
        if (drop === null) {
          await create(actor, node, item, now);
        } else if (active) {
          await collect(actor, active, drop, item, now);
        }
      } catch (error) {
        // A dropped connection can hide a committed result from the caller.
        if (store && account) {
          const [current, saved] = await Promise.all([
            store.readHarvest(node),
            store.inventory(account.id),
          ]);
          set(node, current || undefined);
          Object.assign(inventory, saved);
        }
        throw error;
      } finally {
        pending.delete(node);
      }
    },
  };
}
