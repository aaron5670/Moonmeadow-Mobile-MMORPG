import { expect, test } from "@playwright/test";
import { enter, watchRoom } from "./enter.js";

test("nearby guests signal with touch and keyboard through rotation, reconnect, mute and travel", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(60_000);
  const second = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    await watchRoom(page);
    await Promise.all([enter(page), enter(second)]);
    const open = page.getByRole("button", { name: "Nearby signals" });
    const mine = page.locator("#signal-text");
    const theirs = second.locator("#signal-text");
    await open.tap();
    await expect(page.locator("#signals")).toBeVisible();
    await expect(page.locator("#quests")).toBeHidden();
    await page.screenshot({ path: info.outputPath("signal-wide.png") });
    await page.getByRole("button", { name: "Help here" }).tap();
    await expect(theirs).toContainText("! Help here");
    await second.screenshot({ path: info.outputPath("signal-cue.png") });
    await second.keyboard.down("d");
    await second.keyboard.press("v");
    await expect(second.locator("#signals")).toBeVisible();
    await second.screenshot({ path: info.outputPath("signal-tall.png") });
    await second.setViewportSize({ width: 844, height: 390 });
    const position = second.locator("#position");
    const start = await position.textContent();
    await second.keyboard.press("2");
    await expect(mine).toContainText("➜ On my way");
    await expect(theirs).toHaveText("You · ➜ On my way");
    await expect(theirs).toBeEmpty();
    await expect(position).toHaveText(start ?? "");
    await second.keyboard.up("d");
    await second.keyboard.press("v");
    await second.locator("#signal-mute").tap();
    await second.keyboard.press("Escape");
    await open.tap();
    await page.getByRole("button", { name: "Thanks" }).tap();
    await expect(mine).toHaveText("You · ♥ Thanks");
    await open.tap();
    await page.evaluate(() => window.dispatchEvent(new Event("drop-room")));
    await expect(page.locator("#signals")).toBeHidden();
    await expect(mine).toBeEmpty();
    await expect(theirs).toBeEmpty();
    await expect(open).toBeVisible({ timeout: 20_000 });
    await expect(mine).toBeEmpty();
    await second.keyboard.press("v");
    await second.keyboard.press("1");
    await expect(mine).toContainText("! Help here");
    await page.locator("#travel").tap();
    await page
      .locator("#atlas .route")
      .filter({ hasText: "Willowbrook crossing" })
      .tap();
    await expect(page.locator("#atlas")).toBeHidden();
    await expect(open).toBeHidden();
    await expect(mine).toBeEmpty();
    expect(await page.pageErrors()).toEqual([]);
    expect(await second.pageErrors()).toEqual([]);
  } finally {
    await second.close();
  }
});
