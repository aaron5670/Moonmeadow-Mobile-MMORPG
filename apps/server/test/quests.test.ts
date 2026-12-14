import assert from "node:assert/strict";
import { test } from "node:test";
import type { JournalUpdate } from "@rpg/protocol";
import { blankJournal, guides, Player } from "@rpg/protocol";
import { adventures } from "../src/quests.ts";

test("relic quests honor existing treasures, range, failed saves and duplicate requests", async () => {
  const hero = new Player();
  Object.assign(hero, { hp: 100, grounded: true, x: 4104, y: 384, xp: 0 });
  const updates: JournalUpdate[] = [];
  let writes = 0;
  const quests = adventures(
    hero,
    { ...blankJournal(), mira: "done", bram: "done" },
    () => {
      writes += 1;
      return Promise.resolve(writes !== 2);
    },
    (entry) => updates.push(entry)
  );
  const accept = { id: "elara", action: "accept" };
  const claim = { ...accept, action: "claim" };
  const relic = { thorn: 1 };
  quests.act(accept, relic, 0);
  assert.ok(updates.at(-1)?.error);
  hero.x = guides.elara.x;
  hero.y = 320;
  quests.act(claim, relic, 250);
  assert.equal(writes, 0);
  quests.act(accept, relic, 500);
  await quests.flush();
  quests.act(claim, { shell: 1 }, 750);
  assert.equal(writes, 1);
  quests.act(claim, relic, 1000);
  assert.equal(await quests.flush(), false);
  assert.equal(hero.xp, 0);
  assert.equal(hero.laureate, false);
  assert.equal(updates.at(-1)?.book.elara, "active");
  quests.act(claim, relic, 1250);
  quests.act(claim, relic, 1500);
  assert.equal(await quests.flush(), true);
  quests.act(claim, relic, 1750);
  assert.equal(writes, 3);
  assert.equal(hero.xp, 60);
  assert.equal(hero.laureate, true);
  assert.equal(relic.thorn, 1);
  assert.equal(updates.at(-1)?.book.elara, "done");
});

test("the falling star survives failed writes, skip and replay without rewards", async () => {
  const hero = new Player();
  Object.assign(hero, { hp: 100, grounded: true, x: 4104, y: 384, xp: 0 });
  const updates: JournalUpdate[] = [];
  let fail = false;
  const quests = adventures(
    hero,
    blankJournal(),
    (_before, _next, xp) => {
      assert.equal(xp, 0);
      return Promise.resolve(!fail);
    },
    (entry) => updates.push(entry)
  );
  const act = (action: string, now: number) => {
    quests.act({ id: "origin", action }, {}, now);
    return quests.flush();
  };
  assert.equal(await act("start", 0), true);
  assert.equal(await act("inspect", 300), undefined);
  fail = true;
  quests.jumped(400);
  assert.equal(await quests.flush(), false);
  assert.equal(
    updates.at(-1)?.error,
    "Could not save your journal. Try again."
  );
  fail = false;
  quests.jumped(2500);
  assert.equal(await quests.flush(), true);
  assert.equal(await act("skip", 2800), true);
  assert.equal(await act("inspect", 3100), undefined);
  assert.equal(await act("resume", 3400), true);
  hero.x = 3800;
  assert.equal(await act("inspect", 3700), undefined);
  hero.x = 4104;
  assert.equal(await act("inspect", 4000), true);
  assert.equal(await act("inspect", 4300), undefined);
  assert.equal(quests.current().chapter?.origin, "done");
  assert.equal(await act("replay", 4600), true);
  assert.equal(quests.current().chapter?.origin, "jump");
  assert.equal(hero.xp, 0);
});

test("Lumi remembers one pond choice without changing a veteran's forest progress", async () => {
  const hero = new Player();
  Object.assign(hero, { hp: 100, grounded: true, x: 3800, y: 384, xp: 100 });
  const bag = { bond: 3, echo: 1, shards: 2 };
  const updates: JournalUpdate[] = [];
  let writes = 0;
  const quests = adventures(
    hero,
    { ...blankJournal(), mira: "done" },
    (_before, _next, xp) => {
      assert.equal(xp, 0);
      writes += 1;
      return Promise.resolve(writes !== 1);
    },
    (update) => updates.push(update)
  );
  const choose = (now: number, action = "food") => {
    quests.act({ id: "lumi", action }, bag, now);
    return quests.flush();
  };
  assert.equal(await choose(0), undefined);
  assert.equal(updates.at(-1)?.error, "Stand by the pond to meet Lumi.");
  hero.x = 4136;
  assert.equal(await choose(250, "feed"), undefined);
  assert.equal(await choose(500), false);
  assert.equal(quests.current().chapter, undefined);
  assert.equal(await choose(750), true);
  assert.equal(await choose(1000, "wait"), undefined);
  assert.equal(quests.current().chapter?.lumi, "food");
  assert.equal(quests.current().chapter?.paused, true);
  assert.equal(quests.current().mira, "done");
  assert.equal(writes, 2);
  assert.equal(hero.xp, 100);
  assert.deepEqual(bag, { bond: 3, echo: 1, shards: 2 });
});

test("Mira compares the reflection only at the east stone without repeating the survey reward", async () => {
  const hero = new Player();
  Object.assign(hero, { hp: 100, grounded: true, x: 4104, y: 384, xp: 15 });
  const updates: JournalUpdate[] = [];
  let writes = 0;
  const quests = adventures(
    hero,
    { ...blankJournal(), mira: "done", west: true, east: true },
    (_before, _next, xp) => {
      assert.equal(xp, 0);
      writes += 1;
      return Promise.resolve(writes !== 1);
    },
    (update) => updates.push(update)
  );
  const choose = (now: number, action = "tower") => {
    quests.act({ id: "reflection", action }, {}, now);
    return quests.flush();
  };
  quests.sync();
  assert.deepEqual(quests.current(), {
    ...blankJournal(),
    mira: "done",
    west: true,
    east: true,
  });
  assert.equal(await choose(0), undefined);
  assert.equal(
    updates.at(-1)?.error,
    "Stand beside the east stone to compare the reflections."
  );
  hero.x = 4168;
  hero.grounded = false;
  assert.equal(await choose(250), undefined);
  hero.grounded = true;
  quests.survey(400);
  assert.equal(await choose(500, "pine"), undefined);
  assert.equal(
    updates.at(-1)?.error,
    "Look again. Which roof stood between the pine and the arch?"
  );
  assert.equal(writes, 0);
  assert.equal(await choose(750), false);
  assert.equal(quests.current().chapter, undefined);
  assert.equal(await choose(1000), true);
  assert.equal(quests.current().chapter?.landmark, "tower");
  assert.equal(quests.current().chapter?.paused, true);
  assert.equal(await choose(1250), undefined);
  assert.equal(writes, 2);
  assert.equal(hero.xp, 15);
});

test("Bram checks the shell and pattern before ringing once for a veteran", async () => {
  const hero = new Player();
  Object.assign(hero, {
    hp: 100,
    grounded: true,
    x: 4104,
    y: 384,
    xp: 25,
    armor: "shell",
  });
  const updates: JournalUpdate[] = [];
  let writes = 0;
  let rings = 0;
  const quests = adventures(
    hero,
    { ...blankJournal(), bram: "done" },
    (_before, _next, xp) => {
      assert.equal(xp, 0);
      writes += 1;
      return Promise.resolve(writes > 1);
    },
    (entry) => updates.push(entry),
    () => {
      throw new Error("No fox reaction");
    },
    () => {
      rings += 1;
    }
  );
  const relic = { shell: 1 };
  const answer = { id: "bell", notes: ["star", "wave", "moon"] };
  quests.act(answer, relic, 0);
  assert.equal(updates.at(-1)?.error, "Stand beside Bram to ring the bell.");
  hero.x = guides.bram.x;
  quests.act(answer, {}, 250);
  assert.equal(
    updates.at(-1)?.error,
    "Find the Gloom shell in the first chest in Crystal Hollow."
  );
  quests.act({ ...answer, notes: ["moon", "wave", "star"] }, relic, 500);
  assert.equal(updates.at(-1)?.error, "Start with the star. Follow the marks.");
  quests.act({ ...answer, notes: ["star"] }, relic, 750);
  assert.equal(writes, 0);
  quests.act(answer, relic, 1000);
  assert.equal(await quests.flush(), false);
  assert.equal(rings, 0);
  quests.act(answer, relic, 1250);
  quests.act(answer, relic, 1251);
  assert.equal(await quests.flush(), true);
  quests.act(answer, relic, 1600);
  assert.equal(quests.current().chapter?.bell, true);
  assert.equal(quests.current().chapter?.paused, true);
  assert.equal(writes, 2);
  assert.equal(rings, 1);
  assert.equal(hero.xp, 25);
  assert.equal(hero.armor, "shell");
  assert.deepEqual(relic, { shell: 1 });
});

test("Elara’s compass requires a real sprout and survives failed and repeated planting", async () => {
  const hero = new Player();
  Object.assign(hero, { hp: 100, grounded: true, x: 4268, y: 2016, xp: 120 });
  const updates: JournalUpdate[] = [];
  let writes = 0;
  const quests = adventures(
    hero,
    { ...blankJournal(), elara: "done" },
    () => {
      writes += 1;
      return Promise.resolve(writes !== 2);
    },
    (entry) => updates.push(entry)
  );
  const bag = { thorn: 1 };
  const act = (action: string, now: number, stage = 3) =>
    quests.act({ id: "sprout", action }, bag, now, stage);
  act("examine", 0, 2);
  assert.equal(
    updates.at(-1)?.error,
    "Look for the sprout after Elder Bloom or check the pollen at the Hollow gate."
  );
  act("garden", 250);
  assert.equal(writes, 0);
  act("examine", 500);
  assert.equal(await quests.flush(), true);
  assert.equal(quests.current().chapter?.sprout, "carried");
  act("window", 750);
  assert.equal(writes, 1);
  hero.x = guides.elara.x;
  hero.y = 352;
  act("window", 1000);
  assert.equal(await quests.flush(), false);
  assert.equal(quests.current().chapter?.sprout, "carried");
  act("window", 1250);
  act("garden", 1500);
  assert.equal(await quests.flush(), true);
  act("garden", 1750);
  assert.equal(quests.current().chapter?.sprout, "window");
  assert.equal(writes, 3);
  assert.equal(hero.xp, 120);
  assert.deepEqual(bag, { thorn: 1 });
});
