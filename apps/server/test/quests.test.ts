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
