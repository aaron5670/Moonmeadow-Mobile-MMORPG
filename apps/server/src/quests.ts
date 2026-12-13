import type {
  Inventory,
  Journal,
  JournalUpdate,
  Player,
  Villager,
} from "@rpg/protocol";
import {
  FLOOR,
  fulfilled,
  guides,
  landmarks,
  nearby,
  questIntent,
  villagers,
} from "@rpg/protocol";

type Hero = InstanceType<typeof Player>;
type Save = (before: Journal, next: Journal, xp: number) => Promise<boolean>;
export function adventures(
  hero: Hero,
  initial: Journal,
  save: Save,
  send: (update: JournalUpdate) => void
) {
  let book = initial;
  let pending: Promise<boolean> | undefined;
  let retry = 0;
  let nextAction = 0;
  function badge() {
    hero.laureate = villagers.every((id) => book[id] === "done");
  }
  badge();
  function commit(next: Journal, now: number, earned?: Villager) {
    const xp = earned ? guides[earned].xp : 0;
    pending = save(book, next, xp)
      .catch(() => false)
      .then((ok) => {
        pending = undefined;
        if (!ok) {
          retry = now + 2000;
          send({ book, error: "Could not save your journal. Try again." });
          return false;
        }
        book = next;
        hero.xp += xp;
        badge();
        send(earned ? { book, earned } : { book });
        return true;
      });
  }
  function survey(now: number) {
    if (
      book.mira !== "active" ||
      pending ||
      now < retry ||
      !hero.hp ||
      !hero.grounded ||
      hero.y !== FLOOR
    ) {
      return;
    }
    if (!book.west && Math.abs(hero.x - landmarks.west) <= 10) {
      commit({ ...book, west: true }, now);
    } else if (!book.east && Math.abs(hero.x - landmarks.east) <= 10) {
      commit({ ...book, east: true }, now);
    }
  }
  function act(raw: unknown, bag: Inventory, now: number) {
    if (pending || now < nextAction) {
      send({ book, error: "Wait a moment and try again." });
      return;
    }
    nextAction = now + 200;
    const intent = questIntent.safeParse(raw);
    if (!(intent.success && nearby(hero, intent.data.id))) {
      send({ book, error: "Stand beside the villager to talk." });
      return;
    }
    const { id, action } = intent.data;
    if (action === "accept" && book[id] === "available") {
      commit({ ...book, [id]: "active" }, now);
    } else if (
      action === "claim" &&
      book[id] === "active" &&
      fulfilled(book, id, bag)
    ) {
      commit({ ...book, [id]: "done" }, now, id);
    } else {
      send({ book, error: "Check your journal for the next step." });
    }
  }
  return {
    survey,
    act,
    current: () => book,
    sync: () => send({ book }),
    flush: () => pending,
  };
}
