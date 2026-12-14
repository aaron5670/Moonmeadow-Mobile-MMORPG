import type {
  BellNote,
  Chapter,
  Inventory,
  Journal,
  JournalUpdate,
  LumiChoice,
  Player,
  Villager,
} from "@rpg/protocol";
import {
  atPond,
  atReflection,
  atWorksite,
  bellPattern,
  FLOOR,
  firstJournal,
  fulfilled,
  guides,
  hasThreeClues,
  landmarks,
  nearby,
  questIntent,
  sproutSite,
  villagers,
} from "@rpg/protocol";

type Hero = InstanceType<typeof Player>;
type Save = (before: Journal, next: Journal, xp: number) => Promise<boolean>;
export function adventures(
  hero: Hero,
  initial: Journal,
  save: Save,
  send: (update: JournalUpdate) => void,
  react?: () => void,
  ring?: () => void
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
        const metLumi = !book.chapter?.lumi && next.chapter?.lumi;
        const answered = !book.chapter?.bell && next.chapter?.bell;
        book = next;
        if (answered) {
          ring?.();
        }
        if (metLumi) {
          react?.();
        }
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
  function jumped(now: number) {
    const { chapter } = book;
    if (
      chapter?.origin === "jump" &&
      !chapter.paused &&
      !pending &&
      now >= retry &&
      atPond(hero)
    ) {
      commit({ ...book, chapter: { ...chapter, origin: "inspect" } }, now);
    }
  }
  function origin(action: string, now: number) {
    const { chapter } = book;
    if (chapter) {
      const next = advanceOrigin(chapter, action, hero);
      if (next) {
        commit({ ...book, chapter: next }, now);
        return;
      }
    } else if (action === "start") {
      commit({ ...book, chapter: firstJournal().chapter }, now);
      return;
    }
    send({ book, error: "Check The Falling Star in your journal." });
  }
  function chapterForClue(): Chapter {
    return book.chapter ?? { version: 1, origin: "jump", paused: true };
  }
  function compareMap(action: string, now: number) {
    if (book.mira !== "done" || book.chapter?.landmark) {
      send({ book, error: "Check Mira’s map in your journal." });
    } else if (!atReflection(hero)) {
      send({
        book,
        error: "Stand beside the east stone to compare the reflections.",
      });
    } else if (action === "tower") {
      commit(
        { ...book, chapter: { ...chapterForClue(), landmark: action } },
        now
      );
    } else {
      send({
        book,
        error: "Look again. Which roof stood between the pine and the arch?",
      });
    }
  }
  function answerBell(notes: BellNote[], bag: Inventory, now: number) {
    if (!nearby(hero, "bram")) {
      send({ book, error: "Stand beside Bram to ring the bell." });
    } else if (!bag.shell) {
      send({
        book,
        error: "Find the Gloom shell in the first chest in Crystal Hollow.",
      });
    } else if (book.bram !== "done" || book.chapter?.bell) {
      send({ book, error: "Check Bram’s quest in your journal." });
    } else if (bellPattern.some((note, i) => notes[i] !== note)) {
      send({ book, error: "Start with the star. Follow the marks." });
    } else {
      commit({ ...book, chapter: { ...chapterForClue(), bell: true } }, now);
    }
  }
  function meetLumi(action: LumiChoice, now: number) {
    if (!(hero.grounded && atPond(hero))) {
      send({ book, error: "Stand by the pond to meet Lumi." });
    } else if (book.chapter?.lumi) {
      send({ book, error: "Lumi remembers your first choice." });
    } else {
      commit({ ...book, chapter: { ...chapterForClue(), lumi: action } }, now);
    }
  }
  function grow(
    action: "examine" | "garden" | "window",
    bag: Inventory,
    now: number,
    stage: number
  ) {
    const chapter = chapterForClue();
    if (action === "examine") {
      const site = sproutSite(hero, stage);
      if (
        chapter.sprout ||
        !(site === "roots" || (site === "pollen" && bag.thorn))
      ) {
        send({
          book,
          error:
            "Look for the sprout after Elder Bloom or check the pollen at the Hollow gate.",
        });
        return;
      }
      commit({ ...book, chapter: { ...chapter, sprout: "carried" } }, now);
    } else if (
      chapter.sprout === "carried" &&
      book.elara === "done" &&
      nearby(hero, "elara")
    ) {
      commit({ ...book, chapter: { ...chapter, sprout: action } }, now);
    } else {
      send({ book, error: "Bring the sprout to Elara after her quest." });
    }
  }
  function investigate(now: number, victory: number) {
    const { chapter } = book;
    if (!(chapter && hasThreeClues(chapter))) {
      send({ book, error: "Find the map, bell and compass clues first." });
    } else if (chapter.shore) {
      send({ book, error: "Read The lost shore in your journal." });
    } else if (hero.hp && atWorksite(hero)) {
      commit(
        {
          ...book,
          chapter: { ...chapter, shore: victory ? "aftermath" : "traces" },
        },
        now
      );
    } else {
      send({ book, error: "Stand by the lantern at Willowbrook crossing." });
    }
  }
  function act(
    raw: unknown,
    bag: Inventory,
    now: number,
    stage = 0,
    victory = 0
  ) {
    if (pending || now < nextAction) {
      send({ book, error: "Wait a moment and try again." });
      return;
    }
    nextAction = now + 200;
    const intent = questIntent.safeParse(raw);
    if (!intent.success) {
      send({ book, error: "Check your journal for the next step." });
      return;
    }
    switch (intent.data.id) {
      case "shore":
        investigate(now, victory);
        return;
      case "sprout":
        grow(intent.data.action, bag, now, stage);
        return;
      case "bell":
        answerBell(intent.data.notes, bag, now);
        return;
      case "origin":
        origin(intent.data.action, now);
        return;
      case "reflection":
        compareMap(intent.data.action, now);
        return;
      case "lumi":
        meetLumi(intent.data.action, now);
        return;
      default:
        break;
    }
    if (!nearby(hero, intent.data.id)) {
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
    jumped,
    survey,
    act,
    current: () => book,
    sync: () => send({ book }),
    flush: () => pending,
  };
}

function advanceOrigin(
  chapter: Chapter,
  action: string,
  hero: Hero
): Chapter | undefined {
  if (chapter.origin === "done") {
    return action === "replay"
      ? { ...chapter, origin: "jump", paused: false }
      : undefined;
  }
  if (chapter.paused) {
    return action === "resume" ? { ...chapter, paused: false } : undefined;
  }
  if (action === "skip") {
    return { ...chapter, paused: true };
  }
  if (
    action === "inspect" &&
    chapter.origin === "inspect" &&
    hero.grounded &&
    atPond(hero)
  ) {
    return { ...chapter, origin: "done" };
  }
  return undefined;
}
