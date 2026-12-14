import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

async function walk(page: Page, x: number) {
  const current = Number(
    (await page.locator("#position").innerText()).slice(2)
  );
  const right = current < x;
  const key = right ? "ArrowRight" : "ArrowLeft";
  await page.keyboard.down(key);
  await page.waitForFunction(
    ({ goal, east }) => {
      const at = Number(
        document.querySelector("#position")?.textContent?.slice(2)
      );
      return east ? at >= goal - 6 : at <= goal + 6;
    },
    { goal: x, east: right },
    { timeout: 9000 }
  );
  await page.keyboard.up(key);
}
async function go(page: Page, name: string) {
  await page.locator("#travel").tap();
  await page.locator("#atlas .route").filter({ hasText: name }).tap();
  await expect(page.locator("#atlas")).toBeHidden();
}
async function beam(
  page: Page,
  count: number,
  snapshot: (name: string) => string
) {
  await walk(page, 1176);
  const hint = page.locator("#moonfall");
  const action = page.locator("#trail");
  await expect(action).toHaveAccessibleName("Pick up beam");
  await expect(hint).toContainText("Pick up a beam");
  if (count === 1) {
    await page.screenshot({ path: snapshot("pickup.png") });
    await page.keyboard.press("r");
  } else {
    await action.tap();
  }
  await expect(hint).toContainText("Carrying a beam");
  await expect(action).toBeHidden();
  await walk(page, 1256);
  await expect(action).toHaveAccessibleName("Place beam");
  await expect(hint).toContainText("Place your beam");
  await expect(hint).not.toContainText("Beam picked up!");
  await page.screenshot({ path: snapshot(`carry-${count}.png`) });
  await action.tap();
  await expect(action).toBeHidden();
  if (count < 3) {
    await expect(hint).toContainText(`Bridge ${count}/3`);
    await expect(hint).toContainText("← Back to the logs");
  }
}
async function fight(page: Page) {
  for (let count = 0; count < 11; count += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: One tap per server cooldown.
    await page.locator("#attack").tap();

    await expect(page.locator("#attack")).toBeDisabled();
  }
}
test("a falling star, a shared bridge and a journey home", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(95_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const other = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  other.on("pageerror", (error) => errors.push(error.message));
  await other.emulateMedia({ reducedMotion: "reduce" });
  try {
    await enter(page);
    await enter(other);
    await go(page, "Whispering Forest");
    await go(other, "Whispering Forest");
    const hint = page.locator("#moonfall");
    await expect(hint).toContainText("Bridge 0/3");
    await page.keyboard.press("r");
    await expect(hint).toContainText("Lumi trusts you");
    const snapshot = (name: string) => info.outputPath(name);
    await beam(page, 1, snapshot);
    await expect(other.locator("#moonfall")).toContainText("Bridge 1/3");
    await beam(other, 2, snapshot);
    await expect(hint).toContainText("Bridge 2/3");
    await expect(page.locator("#trail")).toBeHidden();
    await page.screenshot({ path: info.outputPath("bridge.png") });
    await beam(page, 3, snapshot);
    await expect(hint).toContainText("Bridge complete");
    await expect(other.locator("#moonfall")).toContainText("Cross");
    await walk(page, 1312);
    await page.screenshot({ path: snapshot("crossing.png") });
    await walk(page, 1472);
    await page.getByRole("button", { name: "Play with Lumi" }).tap();
    await walk(page, 1584);
    await page.screenshot({ path: info.outputPath("waterfall.png") });
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "Listen to Echo" }).tap();
    await expect(hint).toContainText("Echo found");
    await page.keyboard.press("q");
    await expect(page.locator("#quests")).toContainText("Lumi · Bond 3/3");
    await expect(page.locator("#quests")).toContainText("A city glimmers");
    await page.screenshot({ path: info.outputPath("echo.png") });
    await page
      .locator("#quests")
      .getByRole("button", { name: "Quests", exact: true })
      .tap();
    await expect(page.locator("#quests")).toContainText("The missing margins");
    await page
      .locator("#quests")
      .getByRole("button", { name: "Moonfall", exact: true })
      .tap();
    await expect(page.locator("#quests")).toContainText("A city glimmers");
    await page.keyboard.press("Escape");
    await go(page, "Bell Moonstone");
    await walk(other, 1736);
    await page.getByRole("button", { name: "Ring star bell" }).tap();
    await expect(other.locator("#moonfall")).toContainText("A star falls");
    // Sample the middle of the one-shot PixelFX shower.
    await page.waitForTimeout(720);
    await page.screenshot({ path: info.outputPath("fall.png") });
    await expect(hint).toContainText("Starwarden");
    await Promise.all([walk(page, 1852), walk(other, 1852)]);
    await page.screenshot({ path: info.outputPath("guardian.png") });
    await Promise.all([fight(page), fight(other)]);
    await expect(hint).toContainText("Collect the fragment");
    await page.setViewportSize({ width: 390, height: 844 });
    await walk(page, 1976);
    await page.screenshot({ path: info.outputPath("afterglow.png") });
    await page.getByRole("button", { name: "Collect fragment" }).tap();
    await expect(hint).toContainText("Starbloom unlocked");
    await go(page, "Bell Moonstone");
    await page.getByRole("button", { name: "Craft Starlight" }).tap();
    await expect(hint).toContainText("Starlight lamp unlocked");
    await page.keyboard.press("i");
    await page.locator("#gear").tap();
    await page.getByRole("button", { name: "Equip starwarden mantle" }).tap();
    await expect(page.locator("#equipment")).toContainText("10 DEF");
    await page.keyboard.press("Escape");
    await go(page, "Return to Moonmeadow");
    await expect(page.locator("#position")).toHaveText("X 4104");
    await page.keyboard.press("m");
    await page
      .locator("#atlas .route")
      .filter({ hasText: "Start my homestead" })
      .tap();
    await page.getByRole("button", { name: "Create and travel" }).tap();
    await expect(page.locator("#home-location")).toContainText("Public");
    await go(page, "Enter cottage");
    await expect(page.locator("#home-location")).toContainText("Hearth");
    await page.keyboard.press("g");
    await page.getByRole("button", { name: "Furniture", exact: true }).tap();
    await expect(page.getByRole("button", { name: "Starlight" })).toBeVisible();
    await page.getByRole("button", { name: "Starbloom" }).tap();
    await expect(page.locator("#atlas")).toBeHidden();
    await page.screenshot({ path: info.outputPath("starbloom.png") });
    expect(errors).toEqual([]);
  } finally {
    await other.close();
  }
});
