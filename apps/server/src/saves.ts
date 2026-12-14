import { ROWS, TILE, WORLD_WIDTH } from "@rpg/protocol";
import type { Point, Store } from "./storage.ts";
import type { Terrain } from "./terrain.ts";

export function safe(point: Point, terrain: Terrain) {
  const { x, y } = point;
  if (
    !(
      x >= 10 &&
      x <= WORLD_WIDTH - 10 &&
      y >= 17 &&
      y < ROWS * TILE &&
      y % TILE === 0
    )
  ) {
    return false;
  }
  let supported = false;
  for (
    let col = Math.floor((x - 6) / TILE);
    col < Math.ceil((x + 6) / TILE);
    col += 1
  ) {
    const floor = terrain(col, y / TILE);
    if (floor && floor !== "c" && floor !== "0") {
      supported = true;
    }
    for (let row = y / TILE - 2; row < y / TILE; row += 1) {
      const id = terrain(col, row);
      if (id !== "0" && id !== "c" && id !== "9") {
        return false;
      }
    }
  }
  return supported;
}

type Account = Awaited<ReturnType<Store["claim"]>>;
export function checkpoint(
  store: Store,
  account: Account,
  spawn: Point,
  warn: (error: boolean) => void
) {
  let saved = account.position;
  let pending: Promise<void> | undefined;
  const latest = { x: spawn.x, y: spawn.y };
  function dirty() {
    return saved?.x !== latest.x || saved.y !== latest.y;
  }
  async function flush() {
    if (pending) {
      await pending;
    }
    if (!dirty() || pending) {
      return;
    }
    const point = { ...latest };
    pending = store
      .checkpoint(account.id, account.writer, point)
      .then((ok) => {
        if (ok) {
          saved = point;
        }
        warn(!ok);
      })
      .catch(() => warn(true))
      .finally(() => {
        pending = undefined;
      });
    await pending;
  }
  return { latest, flush, saved: () => !dirty() };
}

// Serialize handoff and departure for the same guest across rooms in this process.
export function ownership() {
  const active = new Map<string, () => Promise<void>>();
  const queues = new Map<string, Promise<void>>();
  function serial(id: string, work: () => Promise<void>) {
    const next = (queues.get(id) ?? Promise.resolve()).then(work);
    const tail = next
      .catch(() => undefined)
      .finally(() => {
        if (queues.get(id) === tail) {
          queues.delete(id);
        }
      });
    queues.set(id, tail);
    return next;
  }
  return {
    revoke(id: string) {
      return serial(id, async () => {
        const retire = active.get(id);
        active.delete(id);
        await retire?.();
      });
    },
    join(
      id: string,
      valid: () => Promise<boolean>,
      enter: () => Promise<() => Promise<void>>
    ) {
      return serial(id, async () => {
        if (!(await valid())) {
          throw new Error("Session expired");
        }
        const retire = active.get(id);
        if (retire) {
          await retire();
        }
        active.delete(id);
        active.set(id, await enter());
      });
    },
    move(
      id: string,
      source: () => Promise<void>,
      handoff: () => Promise<() => Promise<void>>
    ) {
      return serial(id, async () => {
        if (active.get(id) !== source) {
          throw new Error("Session replaced");
        }
        active.set(id, await handoff());
      });
    },
    leave(id: string, retire: () => Promise<void>) {
      return serial(id, async () => {
        if (active.get(id) === retire) {
          active.delete(id);
          await retire();
        }
      });
    },
  };
}
