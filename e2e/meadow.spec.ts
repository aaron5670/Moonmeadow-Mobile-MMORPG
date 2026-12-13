import { expect, test } from "@playwright/test";

test("two browsers join, move by keyboard and touch, then leave", async ({
  page,
  browser,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Moonmeadow · Mobile RPG");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("output")).toHaveText("1 online");
  const other = await browser.newPage({
    locale: "nl-NL",
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  await other.goto("/");
  await expect(other.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("output")).toHaveText("2 online");
  await expect(other.locator("output")).toHaveText("2 online");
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
  await expect(page.locator("output")).toHaveText("1 online");
  expect(errors).toEqual([]);
});

test("descend the first shaft, stream underground and rotate the phone", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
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

test("customize a scout by touch, save, reopen and cancel", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("1 online");
  const edit = page.getByRole("button", { name: "Customize character" });
  await edit.tap();
  const field = page.getByLabel("Name");
  await field.fill("1");
  await page.getByRole("button", { name: "Save" }).tap();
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
  await page.getByRole("button", { name: "Save" }).tap();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.screenshot({ path: info.outputPath("luna.png") });
  await page.setViewportSize({ width: 844, height: 390 });
  await edit.tap();
  await expect(field).toHaveValue("Luna");
  await expect(page.getByRole("button", { name: "Braid" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await page.screenshot({ path: info.outputPath("outfit.png") });
  await field.fill("Willow");
  await page.getByRole("button", { name: "Close" }).tap();
  await edit.tap();
  await expect(field).toHaveValue("Luna");
});

test("share a drop and inspect the private stack by touch and keyboard", async ({
  page,
  browser,
}, info) => {
  await page.goto("/");
  const gather = page.locator("#gather");
  await expect(gather).toHaveText("Gather plant fiber");
  const other = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  await other.goto("/");
  await expect(other.locator("output")).toHaveText("2 online");
  await page.keyboard.press("e");
  await expect(other.locator("#gather")).toHaveText("Pick up plant fiber");
  await other.screenshot({ path: info.outputPath("drop.png") });
  await other.locator("#gather").tap();
  await expect(gather).toHaveText("Gather plant fiber");
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("0");
  await expect(other.locator("#hotbar button").nth(1)).toHaveText("1");
  await other.locator("#hotbar button").nth(1).tap();
  await expect(other.locator("#inventory li").nth(1)).toBeFocused();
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
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const stats = page.locator("#stats");
  const attack = page.locator("#attack");
  await expect(stats).toHaveText("100 HP · 0 XP");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator("#position")).toHaveText("X 4170");
  await page.keyboard.press("Space");
  await expect(page.locator("#position")).toHaveAttribute("data-y", "368");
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
});
