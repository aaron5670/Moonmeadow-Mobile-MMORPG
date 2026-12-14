import { gathering } from "./gathering.ts";
import { guests } from "./guest.ts";
import { carve } from "./hollow.ts";

import type { Store } from "./storage.ts";
import { workshop } from "./workshop.ts";
export function runtime(store: Store, origin: string | undefined) {
  return {
    store,

    workshop: workshop(store.level, store.workshop),
    auth: guests(store, origin),

    gathering: gathering(
      carve(store.level).props,
      store.gathering,
      store.activeHarvests
    ),
  };
}
export type Runtime = ReturnType<typeof runtime>;
