import { homesteads } from "./farm.ts";
import { gathering } from "./gathering.ts";
import { guests } from "./guest.ts";
import { ownership } from "./saves.ts";
import type { Store } from "./storage.ts";
import { workshop } from "./workshop.ts";
export function runtime(store: Store, origin: string | undefined) {
  return {
    store,
    farms: homesteads(store.workshop),
    workshop: workshop(store.level, store.workshop),
    auth: guests(store, origin),
    ownership: ownership(store),
    gathering: gathering(
      store.level.props,
      store.gathering,
      store.activeHarvests
    ),
  };
}
export type Runtime = ReturnType<typeof runtime>;
