import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

const dashLanding = /^X 39(?:3[6-9]|4[0-7])$/u;
const pickFruit = /^Pick /u;
const destinations = {
  meadow: ["Moonmeadow", 4104],
  crossing: ["Willowbrook crossing", 3128],
  mira: ["Moon Market", 3816],
  bram: ["Ember Forge", 3912],
  elara: ["Dew Apothecary", 3720],
  hollow: ["Crystal Hollow", 4376],
} as const;
async function travel(page: Page, location: keyof typeof destinations) {
  const [name, x] = destinations[location];
  await expect(page.locator("#travel")).toBeVisible();
  await page.keyboard.press("m");
  await page.locator("#atlas .route").filter({ hasText: name }).tap();
  await expect(page.locator("#position")).toHaveText(`X ${x}`);
  await expect(page.locator("#atlas")).toBeHidden();
}

test("two browsers join, move by keyboard and touch, then leave", async ({
  page,
  browser,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await enter(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Moonmeadow · Mobile RPG");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
  const other = await browser.newPage({
    locale: "nl-NL",
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  await enter(other);
  await expect(other.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#status")).toHaveText("2 online");
  await expect(other.locator("#status")).toHaveText("2 online");
  const position = async () =>
    Number((await page.locator("#position").innerText()).slice(2));
  const x = await position();
  const hud = page.locator("#position");
  await expect(hud).toHaveAttribute("data-chunks", "7,0 8,0 9,0 7,1 8,1 9,1");
  await page.keyboard.down("Space");
  await expect(hud).toHaveAttribute("data-grounded", "false");
  await expect(hud).toHaveAttribute("data-grounded", "true");
  await page.keyboard.up("Space");
  await other.getByRole("button", { name: "Jump" }).tap();
  await expect(other.locator("#position")).toHaveAttribute(
    "data-grounded",
    "false"
  );
  await expect(other.locator("#position")).toHaveAttribute(
    "data-grounded",
    "true"
  );
  await page.keyboard.down("ArrowLeft");
  await expect.poll(position).toBeLessThan(x - 10);
  await expect(hud).toHaveAttribute("data-chunks", "6,0 7,0 8,0 6,1 7,1 8,1");
  await page.keyboard.up("ArrowLeft");
  const cdp = await page.context().newCDPSession(page);
  const button = await page
    .getByRole("button", { name: "Right" })
    .boundingBox();
  if (!button) {
    throw new Error("Missing touch control");
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: button.x + 10, y: button.y + 10 }],
  });
  const jump = await page.getByRole("button", { name: "Jump" }).boundingBox();
  if (!jump) {
    throw new Error("Missing jump control");
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: button.x + 10, y: button.y + 10, id: 0 },
      { x: jump.x + 20, y: jump.y + 20, id: 1 },
    ],
  });
  await expect(hud).toHaveAttribute("data-grounded", "false");
  await expect.poll(position).toBeGreaterThan(x + 5);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(hud).toHaveAttribute("data-grounded", "true");
  await expect(hud).toHaveAttribute("data-chunks", "7,0 8,0 9,0 7,1 8,1 9,1");
  await page.screenshot({ path: info.outputPath("landscape.png") });
  await other.screenshot({ path: info.outputPath("portrait.png") });
  await page.keyboard.down("ArrowRight");
  await expect(hud).toHaveText("X 4170");
  await page.keyboard.up("ArrowRight");
  await expect(other.locator("#lamp")).toHaveText("Turn off");
  await page.locator("#lamp").tap();
  await expect(other.locator("#lamp")).toHaveText("Turn on");
  await other.close();
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
  expect(errors).toEqual([]);
});

test("descend the first shaft, stream underground and rotate the phone", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await enter(page);
  const hud = page.locator("#position");
  await expect(hud).toHaveAttribute("data-y", "384");
  await page.keyboard.down("ArrowRight");
  await expect(hud).toHaveText("X 4170");
  await page.keyboard.press("Space");
  await expect(hud).toHaveAttribute("data-y", "416", { timeout: 9000 });
  await page.keyboard.up("ArrowRight");
  for (const [key, y] of [
    ["ArrowLeft", 448],
    ["ArrowRight", 480],
    ["ArrowLeft", 512],
    ["ArrowRight", 544],
  ] as const) {
    // biome-ignore lint/performance/noAwaitInLoops: wait for each server-authoritative landing.
    await page.keyboard.down(key);
    await expect(hud).toHaveAttribute("data-y", String(y));
    await page.keyboard.up(key);
  }
  await page.keyboard.down("ArrowLeft");
  await expect(hud).toHaveText("X 4422");
  await page.keyboard.up("ArrowLeft");
  await expect(hud).toHaveAttribute("data-y", "608");
  await expect(hud).toHaveAttribute(
    "data-chunks",
    "7,0 8,0 9,0 7,1 8,1 9,1 7,2 8,2 9,2"
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(hud).toHaveAttribute("data-grounded", "true");
  await page.screenshot({ path: info.outputPath("shaft.png") });
  expect(errors).toEqual([]);
});

test("customize only during guest setup and continue", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.locator("#guest")).toBeVisible();
  await page.screenshot({ path: info.outputPath("title-wide.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: info.outputPath("title.png") });
  await page.locator("#guest").tap();
  const field = page
    .getByLabel("Username", { exact: true })
    .filter({ visible: true });
  await field.fill("1");
  await page.getByRole("button", { name: "Start" }).tap();
  await expect(page.locator("#feedback")).toContainText("Start with a letter.");
  await field.fill("Luna");
  await expect(page.locator("#feedback")).toBeEmpty();
  await page.getByRole("button", { name: "Braid" }).tap();
  await page.getByRole("button", { name: "Cloak" }).tap();
  await page
    .getByRole("group", { name: "Hair color" })
    .getByRole("button", { name: "Violet" })
    .tap();
  await page
    .getByRole("group", { name: "Scarf" })
    .getByRole("button", { name: "Amber" })
    .tap();
  await page.screenshot({ path: info.outputPath("wardrobe.png") });
  await page.getByRole("button", { name: "Start" }).tap();
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
  await expect(
    page.getByRole("button", { name: "Customize character" })
  ).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#welcome")).toHaveText("Welcome back, Luna");
  await page.locator("#continue").tap();
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
});

test("share a drop and inspect the private stack by touch and keyboard", async ({
  page,
  browser,
}, info) => {
  await enter(page);
  const gather = page.locator("#gather");
  await expect(gather).toHaveText("Gather plant fiber");
  const other = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  await enter(other);
  await expect(other.locator("#status")).toHaveText("2 online");
  await page.keyboard.press("e");
  await expect(other.locator("#gather")).toHaveText("Pick up plant fiber");
  await other.screenshot({ path: info.outputPath("drop.png") });
  await other.locator("#gather").tap();
  await expect(gather).toHaveText("Gather plant fiber");
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("0");
  await expect(other.locator("#hotbar button").nth(1)).toHaveText("1");
  await other.locator("#hotbar button").nth(1).tap();
  await expect(other.locator("#inventory li").nth(1)).toBeFocused();
  await expect(other.locator("#equipment")).toBeHidden();
  await other.screenshot({ path: info.outputPath("bag.png") });
  await other.locator("#make").tap();
  await expect(
    other.getByRole("button", { name: "Craft campfire" })
  ).toBeDisabled();
  await other.getByRole("button", { name: "Craft banner" }).tap();
  await expect(other.locator("#work-message")).toHaveText("Banner crafted.");
  await other.screenshot({ path: info.outputPath("recipes.png") });
  await other.getByRole("button", { name: "Place banner here" }).tap();
  await expect(other.locator("#inventory")).toBeHidden();
  await expect(other.locator("#hotbar button").nth(1)).toHaveText("0");
  await other.keyboard.press("i");
  await expect(other.locator("#pack")).toHaveText("Pack up banner");
  await other.setViewportSize({ width: 844, height: 390 });
  await other.locator("#make").tap();
  await other.screenshot({ path: info.outputPath("craft-landscape.png") });
  await other.locator("#pack").tap();
  await expect(other.locator("#inventory")).toBeHidden();
  await page.keyboard.press("i");
  await expect(page.locator("#inventory")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#inventory")).toBeHidden();
  await other.close();
});

test("fight a meadow slime with touch and keyboard", async ({ page }, info) => {
  // This journey also visits two separate shops, sells loot and upgrades the sword.
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  const stats = page.locator("#stats");
  const attack = page.locator("#attack");
  await expect(stats).toHaveText("100 HP · 0 XP");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator("#position")).toHaveText("X 4170");
  await page.keyboard.press("Space");
  // Stop alongside the tree on the first terrace.
  await page.waitForFunction(
    () =>
      document.querySelector("#gather")?.textContent === "Gather wood" &&
      Number(document.querySelector("#position")?.textContent?.slice(2)) >= 4225
  );
  await page.keyboard.up("ArrowRight");
  await expect(stats).toHaveText("80 HP · 0 XP", { timeout: 6000 });
  await page.locator("#heal").tap();
  await expect(stats).toHaveText("100 HP · 0 XP");
  await page.keyboard.press("j");
  await expect(attack).toBeDisabled();
  await page.screenshot({ path: info.outputPath("combat.png") });
  await attack.tap();
  await expect(attack).toBeDisabled();
  await attack.tap();
  await expect(stats).toContainText("· 10 XP");
  await expect(page.locator("#hotbar button").last()).toHaveText("1");
  await page.keyboard.press("i");
  await page.locator("#gear").tap();
  await expect(page.locator("#equipment")).toContainText("Level 2");
  await page.getByRole("button", { name: "Vitality 0 +" }).tap();
  await expect(page.locator("#equipment")).toContainText("115 max HP");
  await page.keyboard.press("Escape");
  const gather = page.locator("#gather");
  await expect(gather).toHaveText("Gather wood");
  await gather.tap();
  await expect(gather).toHaveText("Pick up wood");
  await gather.tap();
  await expect(page.locator("#hotbar button").first()).toHaveText("1");
  await page.keyboard.press("i");
  await page.locator("#gear").tap();
  await page.getByRole("button", { name: "Craft oak sword" }).tap();
  await page.getByRole("button", { name: "Equip oak sword" }).tap();
  await expect(page.locator("#equipment")).toContainText("2 ATK");
  await page.keyboard.press("Escape");
  await attack.tap();
  await expect(attack).toBeDisabled();
  await page.screenshot({ path: info.outputPath("sword.png") });
  // Trade the slime crystal and a meadow fiber to pay for the first smith rank.
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(
    () =>
      Number(document.querySelector("#position")?.textContent?.slice(2)) <= 4103
  );
  await page.keyboard.up("ArrowLeft");
  await expect(gather).toHaveText("Gather plant fiber");
  await gather.tap();
  await expect(gather).toHaveText("Pick up plant fiber");
  await gather.tap();
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("1");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await travel(page, "mira");
  await page.keyboard.press("q");
  await tap("Talk to Mira");
  await tap("Enter Moon Market");
  await page.locator("#shop").tap();
  await tap("Sell Crystal");
  await expect(page.locator("#market")).toContainText("10 gold");
  await tap("Sell Fiber");
  await expect(page.locator("#market")).toContainText("13 gold");
  await page.keyboard.press("Escape");
  await tap("Leave");
  await expect(page.locator("#shop")).toBeHidden();
  await travel(page, "bram");
  await page.keyboard.press("t");
  await tap("Enter Ember Forge");
  await page.locator("#shop").tap();
  await page.locator(".smith").first().getByRole("button").tap();
  await expect(page.locator("#market")).toContainText("Sword · 1/3");
  await page.keyboard.press("Escape");
  await page.keyboard.press("i");
  await page.locator("#gear").tap();
  await expect(page.locator("#equipment")).toContainText("3 ATK");
});

test("craft, equip and remove a woven vest by touch", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  const gather = page.locator("#gather");
  await expect(gather).toHaveText("Gather plant fiber");
  await gather.tap();
  await expect(gather).toHaveText("Pick up plant fiber");
  await gather.tap();
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("1");
  await page.keyboard.press("i");
  await page.locator("#gear").tap();
  const action = (name: string) => page.getByRole("button", { name });
  await action("Craft woven vest").tap();
  await action("Equip woven vest").tap();
  await expect(page.locator(".slots")).toContainText("Armor  · Woven vest");
  await expect(page.locator("#equipment")).toContainText("5 DEF");
  await expect(
    page
      .locator("#inventory")
      .evaluate((el) => el.scrollWidth <= el.clientWidth)
  ).resolves.toBe(true);
  await page.screenshot({ path: info.outputPath("gear.png") });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: info.outputPath("kit.png") });
  await action("Remove woven vest").tap();
  await expect(page.locator("#equipment")).toContainText("0 DEF");
});

async function answerBell(page: Page, observer: Page, info: TestInfo) {
  const journal = page.locator("#quests");
  const song = journal.locator(".bell-page");
  const tap = (name: string) => journal.getByRole("button", { name }).tap();
  await page.getByRole("button", { name: "Game menu" }).tap();
  await page.locator("#mute").check();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.keyboard.press("q");
  await tap("Bram’s bell");
  await expect(song).toContainText("★ Star → ≈ Wave → ☾ Moon");
  await tap("Moon");
  await tap("Star");
  await tap("Wave");
  await expect(journal).toContainText("Start with the star.");
  await page.screenshot({ path: info.outputPath("bell-tall.png") });
  await tap("Star");
  await expect(song.locator("output")).toHaveText("★ Star");
  await page.setViewportSize({ width: 568, height: 320 });
  await page.screenshot({ path: info.outputPath("bell-wide.png") });
  // Give the second sequence its own 200 ms quest window.
  await song
    .getByRole("button", { name: "Wave" })
    .press("Enter", { delay: 250 });
  await song.getByRole("button", { name: "Moon" }).press("Space");
  await expect(song).toContainText(
    "A second bell answered from under the water."
  );
  await tap("Close");
  await expect(observer.locator("#origin")).toBeHidden();
  await observer.screenshot({ path: info.outputPath("bell-observer.png") });
  await page.screenshot({ path: info.outputPath("bell-answer.png") });
  await expect(observer.locator("#origin")).toBeVisible();
  await observer.keyboard.press("q");
  await expect(observer.locator("#quests")).toContainText(
    "Quest journal · 0/3"
  );
  await expect(observer.locator("#quests")).not.toContainText("Bell clue");
  await expect(page.locator("#stats")).toContainText("95 XP");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press("i");
  await page.locator("#gear").tap();
  await expect(page.locator("#equipment")).toContainText("16 DEF");
  await page.keyboard.press("Escape");
}

async function lostShore(page: Page, info: TestInfo) {
  const journal = page.locator("#quests");
  const tap = (name: string) =>
    journal.getByRole("button", { name, exact: true }).tap();
  const position = async () =>
    Number((await page.locator("#position").innerText()).slice(2));
  await page.setViewportSize({ width: 844, height: 390 });
  await travel(page, "mira");
  await page.keyboard.press("t");
  await tap("Accept quest");
  await expect(journal).toBeHidden();
  await travel(page, "meadow");
  await page.keyboard.down("ArrowLeft");
  await expect.poll(position, { intervals: [50] }).toBeLessThan(4049);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("ArrowRight");
  await expect.poll(position, { intervals: [50] }).toBeGreaterThan(4159);
  await page.keyboard.up("ArrowRight");
  await travel(page, "mira");
  await page.keyboard.press("t");
  await tap("Claim reward");
  await expect(journal).toBeHidden();
  await travel(page, "meadow");
  await page.keyboard.down("ArrowRight");
  await expect.poll(position, { intervals: [50] }).toBeGreaterThan(4160);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("q");
  await tap("Mira’s map");
  await tap("Bell tower");
  await tap("Willowbrook crossing");
  await expect(journal).toContainText("worksite lantern");
  await tap("Close");
  await travel(page, "crossing");
  await expect(page.locator("#talk")).toHaveText("Examine sand");
  await page.screenshot({ path: info.outputPath("shore-bank.png") });
  await page.keyboard.press("t");
  await tap("Combine clues");
  await expect(journal).toContainText(
    "The bell guides stranded travelers home"
  );
  await expect(journal).toContainText("Elder Bloom held sand");
  await expect(journal).toContainText("The guardian keeps the crossing open");
  await expect(journal).toContainText("Sunken Quay");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.screenshot({ path: info.outputPath("shore-tall.png") });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.screenshot({ path: info.outputPath("shore-wide.png") });
  await tap("Close");
  await expect(page.locator("#stats")).toContainText("170 XP");
  await page.keyboard.press("q");
  await tap("The lost shore");
  await expect(journal).toContainText("Sunken Quay");
  await tap("Close");
  const reply = async (id: "mira" | "bram" | "elara", words: string) => {
    await travel(page, id);
    await page.keyboard.press("t");
    await expect(journal).toContainText(words);
    await tap("Close");
  };
  await reply("mira", "steps at Sunken Quay");
  await reply("bram", "I’ll keep ringing");
  await reply("elara", "a living map");
}

test("clear Crystal Hollow, loot both chests and return wearing the relics", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(105_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await enter(page);
  const explore = page.locator("#explore");
  const encounter = page.locator("#encounter");
  const attack = page.locator("#attack");
  const move = async (x: number) => {
    await page.keyboard.down("ArrowRight");
    await page.waitForFunction(
      (position) =>
        document.querySelector("#position")?.textContent === `X ${position}`,
      x
    );
    await page.keyboard.up("ArrowRight");
  };
  async function strike(times: number) {
    for (let i = 0; i < times; i += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: each attack must wait for the previous server cooldown.
      await attack.tap();
      await expect(attack).toBeDisabled();
    }
  }

  const journal = page.locator("#quests");
  const questButton = (name: string) =>
    journal.getByRole("button", { name }).tap();
  async function talkTo(name: string, action: string) {
    await page.keyboard.press("q");
    await questButton(`Talk to ${name}`);
    await questButton(action);
    await expect(journal).toBeHidden();
  }
  await travel(page, "bram");
  await talkTo("Bram", "Accept quest");
  await travel(page, "elara");
  await talkTo("Elara", "Accept quest");
  await travel(page, "hollow");
  await expect(explore).toBeVisible();
  await expect(explore).toHaveText("Crystal Hollow");
  await page.screenshot({ path: info.outputPath("gate.png") });
  await page.getByRole("button", { name: "Silver pollen" }).tap();
  await expect(journal).toContainText("bring Bloomthorn back to this gate");
  await questButton("Close");
  await page.keyboard.press("r");
  await expect(encounter).toContainText("Gloomwing");
  await page.keyboard.down("ArrowRight");
  await page.waitForFunction(
    () =>
      Number(document.querySelector("#position")?.textContent?.slice(2)) >= 3907
  );
  await page.keyboard.up("ArrowRight");
  await expect(encounter).toContainText("Leave red!");
  // Under load a delayed key release can carry us into melee range.
  // Wait out the warning, then step back if necessary before testing the dash.
  await expect(encounter).not.toContainText("Leave red!");
  const coordinate = page.locator("#position");
  if (Number((await coordinate.innerText()).slice(2)) >= 3936) {
    await page.keyboard.press("ArrowLeft", { delay: 300 });
  }
  await expect(encounter).toContainText("Gloomwing · 3/3 · Moonstep!");
  const start = Number((await coordinate.innerText()).slice(2));
  expect(start).toBeLessThan(3936);
  await attack.tap();
  await expect(encounter).toContainText("Gloomwing · 2/3");
  await expect(coordinate).toHaveText(dashLanding);
  const distance = Number((await coordinate.innerText()).slice(2)) - start;
  expect(distance).toBeGreaterThan(0);
  expect(distance).toBeLessThanOrEqual(32);
  await page.screenshot({ path: info.outputPath("moonstep.png") });
  await strike(2);
  await expect(encounter).toContainText("Shardback");
  await page.keyboard.down("ArrowRight");
  await page.waitForFunction(
    () => document.querySelector("#explore")?.textContent === "Open chest"
  );
  await page.keyboard.up("ArrowRight");
  await explore.tap();
  await expect(page.locator("#treasure")).toContainText("Gloom shell");
  await page.keyboard.press("i");
  await page.locator("#gear").tap();
  await page.getByRole("button", { name: "Equip gloom shell" }).tap();
  await expect(page.locator("#equipment")).toContainText("16 DEF");
  await page.getByRole("button", { name: "Strength 0 +" }).tap();
  await expect(page.locator("#equipment")).toContainText("2 ATK");
  await page.keyboard.press("Escape");
  await move(4108);
  await page.screenshot({ path: info.outputPath("beetle.png") });
  await strike(3);
  await expect(encounter).toContainText("Elder Bloom");
  await page.setViewportSize({ width: 390, height: 844 });
  await move(4268);
  await page.waitForFunction(() =>
    document.querySelector("#encounter")?.textContent?.includes("Jump now!")
  );
  await page.keyboard.press("Space");
  await page.screenshot({ path: info.outputPath("boss.png") });
  await expect(page.locator("#position")).toHaveAttribute(
    "data-grounded",
    "true"
  );
  await strike(9);
  await expect(encounter).toContainText("Hollow cleared");
  await expect(page.locator("#talk")).toHaveText("Silver sprout");
  await page.screenshot({ path: info.outputPath("sprout-roots.png") });
  await page.keyboard.press("t");
  await expect(journal).toContainText("Elder Bloom’s roots");
  await questButton("Examine sprout");
  await expect(journal).toContainText("Silver sand clings to the sprout");
  await questButton("Close");
  await move(4346);
  await explore.tap();
  await expect(page.locator("#treasure")).toContainText("Bloomthorn");
  await expect(page.locator("#stats")).toContainText("70 XP");
  await page.keyboard.press("i");
  await page.locator("#gear").tap();
  await page.getByRole("button", { name: "Equip bloomthorn" }).tap();
  await expect(page.locator("#equipment")).toContainText("9 ATK");
  await page.screenshot({ path: info.outputPath("relics.png") });
  await page.keyboard.press("Escape");
  await explore.tap();
  await expect(page.locator("#position")).toHaveText("X 4104");
  await travel(page, "bram");
  await talkTo("Bram", "Claim reward");
  const observer = await browser.newPage({
    locale: "nl-NL",
    hasTouch: true,
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  await enter(observer);
  await travel(observer, "bram");
  await expect(observer.locator("#origin")).toBeVisible();
  await answerBell(page, observer, info);
  await observer.close();
  await expect(page.locator("#stats")).toContainText("95 XP");
  await travel(page, "elara");
  await talkTo("Elara", "Claim reward");
  await expect(page.locator("#stats")).toContainText("155 XP");
  await page.setViewportSize({ width: 320, height: 568 });
  // Let the 200 ms quest gate reopen after the original turn-in.
  await page.keyboard.press("q", { delay: 250 });
  await questButton("Elara’s sprout");
  await expect(journal).toContainText("where to plant");
  await page.screenshot({ path: info.outputPath("sprout-tall.png") });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.screenshot({ path: info.outputPath("sprout-wide.png") });
  await journal.getByRole("button", { name: "In the garden" }).press("Enter");
  await expect(journal).toContainText("the sprout bends west");
  await questButton("Close");
  await page.keyboard.press("i");
  await page.locator("#gear").tap();
  await expect(page.locator("#equipment")).toContainText("9 ATK");
  // Hold through the 800 ms bend so the screenshot captures its direction.
  await page.keyboard.press("Escape", { delay: 900 });
  await expect(page.locator("#stats")).toContainText("155 XP");
  await page.screenshot({ path: info.outputPath("sprout-planted.png") });
  await lostShore(page, info);
  expect(errors).toEqual([]);
});

test("quest journal tracks the meadow survey and awards Mira's seal", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  const journal = page.locator("#journal");
  const dialog = page.locator("#quests");
  const tap = (name: string) => dialog.getByRole("button", { name }).tap();
  await expect(journal).toBeEnabled();
  await expect(page.locator("#position")).toHaveText("X 4104");
  await travel(page, "mira");
  await journal.tap();
  await page.screenshot({ path: info.outputPath("journal.png") });
  await tap("Close");
  // Tap the cartographer herself in the portrait viewport.
  await page.touchscreen.tap(157, 495);
  await expect(dialog).toContainText("Cartographer");
  await tap("Any tips?");
  await expect(dialog).toContainText("gold diamonds");
  await page.screenshot({ path: info.outputPath("mira.png") });
  await tap("Accept quest");
  await expect(dialog).toBeHidden();
  await travel(page, "meadow");
  await page.screenshot({ path: info.outputPath("survey.png") });
  const position = async () =>
    Number((await page.locator("#position").innerText()).slice(2));
  await page.keyboard.down("ArrowLeft");
  await expect.poll(position).toBeLessThan(4049);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("ArrowRight");
  await expect.poll(position).toBeGreaterThan(4159);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("ArrowLeft");
  await expect.poll(position).toBeLessThan(4100);
  await page.keyboard.up("ArrowLeft");
  await travel(page, "mira");
  await page.keyboard.press("t");
  await expect(dialog).toContainText("✓ West stone");
  await expect(dialog).toContainText("✓ East stone");
  await tap("Claim reward");
  await expect(page.locator("#stats")).toContainText("15 XP");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: info.outputPath("quest-earned.png") });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.keyboard.press("q");
  await expect(dialog).toContainText("1/3");
  await expect(dialog).toContainText("Complete · +15 XP");
  await expect(
    dialog.evaluate(
      (el) =>
        el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth
    )
  ).resolves.toBe(true);
  await page.screenshot({ path: info.outputPath("journal-wide.png") });
  await tap("Mira’s map");
  await expect(dialog).toContainText("Walk right past the pond");
  await expect(dialog.getByRole("button", { name: "Bell tower" })).toHaveCount(
    0
  );
  await tap("Close");
  await travel(page, "meadow");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.keyboard.down("ArrowRight");
  await expect.poll(position, { intervals: [50] }).toBeGreaterThan(4160);
  await page.keyboard.up("ArrowRight");
  await page.screenshot({ path: info.outputPath("east-stone.png") });
  await journal.tap();
  await tap("Mira’s map");
  await expect(
    dialog.getByRole("img", {
      name: "Water reflects a pine, a gap and an arch.",
    })
  ).toBeVisible();
  await expect(dialog).toContainText("Which landmark is missing");
  await tap("Pine");
  await expect(dialog).toContainText(
    "Which roof stood between the pine and the arch?"
  );
  await expect(
    dialog.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight
    )
  ).resolves.toBe(true);
  await page.screenshot({ path: info.outputPath("map-tall.png") });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: info.outputPath("map-wide.png") });
  // Allow the server’s 200 ms quest throttle after the wrong guess.
  await page.waitForTimeout(250);
  await dialog.getByRole("button", { name: "Bell tower" }).press("Enter");
  await expect(dialog).toContainText("The bell tower is missing.");
  await tap("All quests");
  await tap("Map clue");
  await expect(dialog).toContainText("Ask Bram about the bell.");
  await expect(page.locator("#stats")).toContainText("15 XP");
});

test("village shops trade, remember a gift and return to the same door", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  const gather = page.locator("#gather");
  test.setTimeout(75_000);
  const shop = page.locator("#shop");
  const market = page.locator("#market");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await expect(gather).toHaveText("Gather plant fiber");
  await gather.tap();
  await expect(gather).toHaveText("Pick up plant fiber");
  await gather.tap();
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("1");
  await travel(page, "mira");
  await page.screenshot({ path: info.outputPath("village.png") });
  await page.keyboard.press("t");
  await tap("Enter Moon Market");
  await expect(shop).toBeVisible();
  await expect(page.locator("#position")).toHaveText("X 2532");
  await page.screenshot({ path: info.outputPath("interior.png") });
  await shop.tap();
  await tap("Sell Fiber");
  await expect(market).toContainText("3 gold");
  await expect(
    market.getByRole("button", { name: "Buy Fiber" })
  ).toBeDisabled();
  await page.screenshot({ path: info.outputPath("trading.png") });
  await page.keyboard.press("Escape");
  await tap("Leave");
  await expect(page.locator("#position")).toHaveText("X 3816");
  await travel(page, "meadow");
  await expect(gather).toHaveText("Gather plant fiber", { timeout: 9000 });
  await gather.tap();
  await expect(gather).toHaveText("Pick up plant fiber");
  await gather.tap();
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("1");
  await travel(page, "mira");
  await page.keyboard.press("t");
  await tap("Enter Moon Market");
  await expect(shop).toBeVisible();
  await page.keyboard.press("b");
  await tap("Sell Fiber");
  await expect(market).toContainText("6 gold");
  await tap("Buy Fiber");
  await expect(market).toContainText("1 gold");
  await tap("Gift 1 fiber");
  await expect(market).toContainText("Neighbor");
  await page.keyboard.press("Escape");
  await tap("Leave");
  await expect(page.locator("#position")).toHaveText("X 3816");
  await travel(page, "meadow");
  await expect(gather).toHaveText("Gather plant fiber", { timeout: 9000 });
  await gather.tap();
  await expect(gather).toHaveText("Pick up plant fiber");
  await gather.tap();
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("1");
  await page.setViewportSize({ width: 844, height: 390 });
  await travel(page, "bram");
  await page.screenshot({ path: info.outputPath("willowbrook.png") });
  await page.keyboard.press("q");
  await tap("Talk to Bram");
  await tap("Enter Ember Forge");
  await expect(shop).toHaveText("Ember Forge");
  await expect(shop).toBeVisible();
  await page.keyboard.press("b");
  await expect(market).toContainText("Armor");
  await page.screenshot({ path: info.outputPath("smith.png") });
  await page.keyboard.press("Escape");
  await tap("Leave");
  await expect(page.locator("#position")).toHaveText("X 3912");
  await travel(page, "elara");
  await page.keyboard.press("t");
  await tap("Enter Dew Apothecary");
  await expect(shop).toHaveText("Dew Apothecary");
  await shop.tap();
  await expect(market).toContainText("Potion");
  await tap("Sell Fiber");
  await expect(market).toContainText("4 gold");
  await tap("Buy Potion");
  await expect(market).toContainText("Potion ×1");
  await page.screenshot({ path: info.outputPath("apothecary.png") });
  await page.keyboard.press("Escape");
  await tap("Leave");
  await expect(page.locator("#position")).toHaveText("X 3720");
  await travel(page, "meadow");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator("#position")).toHaveText("X 4170");
  await page.keyboard.press("Space");
  await page.waitForFunction(
    () =>
      Number(document.querySelector("#position")?.textContent?.slice(2)) >= 4225
  );
  await page.keyboard.up("ArrowRight");
  const potion = page.locator("#drink");
  await expect(potion).toBeEnabled();
  await potion.tap();
  await expect(page.locator("#stats")).toContainText("100 HP");
  await expect(potion).toBeHidden();
});

test("start a homestead, furnish it, cook soup and sell the remaining carrot", async ({
  page,
}, info) => {
  test.setTimeout(45_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  const gather = page.locator("#gather");
  const map = page.locator("#travel");
  const dialog = page.locator("#atlas");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await expect(gather).toHaveText("Gather plant fiber");
  await gather.tap();
  await expect(gather).toHaveText("Pick up plant fiber");
  await gather.tap();
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("1");
  await map.tap();
  await expect(dialog).toContainText("Willowbrook");
  await page.screenshot({ path: info.outputPath("map.png") });
  await dialog.getByText("Start my homestead").tap();
  await expect(
    dialog.getByRole("button", { name: "Public", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await tap("Private");
  await tap("Create and travel");
  const tend = page.locator("#tend");
  await expect(tend).toHaveText("Tend farm");
  await expect(page.locator("#home-location")).toContainText("Private");
  await expect(dialog).toBeHidden();
  await page.keyboard.press("g");
  await tap("Plant carrot in left bed");
  await tap("Water · 8s");
  await tap("Plant pumpkin in right bed");
  await tap("Water · 18s");
  await dialog.getByRole("button", { name: pickFruit }).tap();
  await expect(dialog).toContainText("Fruit picked.");
  await expect(dialog.getByRole("button", { name: pickFruit })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("garden.png") });
  await tap("Workshop");
  await dialog
    .locator(".farm-line")
    .filter({ hasText: "Planter" })
    .getByRole("button")
    .tap();
  await expect(dialog).toContainText("Pack up");
  await tap("Map");
  await dialog.getByText("Return to Willowbrook").tap();
  await expect(tend).toHaveText("Lantern Walk");
  await map.tap();
  await expect(dialog).toContainText("orchard · Private");
  await dialog.getByText("My homestead").tap();
  await expect(tend).toHaveText("Tend farm");
  await tend.tap();
  await expect(dialog).toContainText("Pumpkin");
  await tap("Workshop");
  await expect(dialog).toContainText("Pack up");
  await tap("Garden");
  await expect(dialog.getByText("Harvest ×2").first()).toBeVisible({
    timeout: 12_000,
  });
  await page.keyboard.press("Escape");
  await page.screenshot({ path: info.outputPath("farm.png") });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: info.outputPath("homestead.png") });
  await tend.tap();
  await dialog.getByText("Harvest ×2").first().tap();
  await expect(dialog).toBeHidden();
  await tend.tap();
  await tap("Kitchen");
  const soup = dialog.locator(".farm-line").filter({ hasText: "Carrot soup" });
  await soup.getByText("Cook").tap();
  await expect(soup).toContainText("×1");
  await page.screenshot({ path: info.outputPath("kitchen.png") });
  await soup.getByText("Eat").tap();
  await expect(page.locator("#meal")).toContainText("+2 ATK");
  await map.tap();
  await dialog.getByText("Return to Willowbrook").tap();
  await expect(page.locator("#home-location")).toBeEmpty();
  await expect(page.locator("#meal")).toContainText("+2 ATK");
  await travel(page, "mira");
  await page.screenshot({ path: info.outputPath("town.png") });
  await tap("Talk · Mira");
  await tap("Enter Moon Market");
  await page.locator("#shop").tap();
  await tap("Sell Carrot");
  await expect(page.locator("#market")).toContainText("2 gold");
  expect(errors).toEqual([]);
});
