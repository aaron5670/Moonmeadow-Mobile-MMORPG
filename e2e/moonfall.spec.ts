import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

async function approach(page: Page, x: number, right: boolean) {
  const key = right ? "ArrowRight" : "ArrowLeft";
  await page.keyboard.down(key);
  try {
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
  } finally {
    await page.keyboard.up(key);
  }
}
async function walk(page: Page, x: number) {
  // The server can advance past a marker before it receives keyup.
  await expect
    .poll(
      async () => {
        const at = Number(
          (await page.locator("#position").innerText()).slice(2)
        );
        if (Math.abs(at - x) > 12) {
          await approach(page, x, at < x);
        }
        return Math.abs(at - x);
      },
      { timeout: 12_000, intervals: [150] }
    )
    .toBeLessThanOrEqual(12);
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
async function strike(page: Page) {
  await page.waitForFunction(() => document.querySelector("#attack:enabled"));
  await page.keyboard.press("j");
  await expect(page.locator("#attack")).toBeDisabled();
  // Only the server can apply healing, once the cooldown has expired.
  await page.keyboard.press("h");
}
async function fight(page: Page) {
  for (let count = 0; count < 22; count += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: One hit per server cooldown.
    await strike(page);
  }
}
test("shared forest, personal bridges and solo Starwardens", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(155_000);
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
    await go(page, "Whispering Forest");
    const hint = page.locator("#moonfall");
    await expect(hint).toContainText("Bridge 0/3");
    await page.keyboard.press("r");
    await expect(hint).toContainText("Lumi trusts you");
    const snapshot = (name: string) => info.outputPath(name);
    await beam(page, 1, snapshot);
    await beam(page, 2, snapshot);
    await expect(hint).toContainText("Bridge 2/3");
    await expect(page.locator("#trail")).toBeHidden();
    await page.screenshot({ path: info.outputPath("bridge.png") });
    await beam(page, 3, snapshot);
    await expect(hint).toContainText("Bridge complete");
    await enter(other);
    await expect(other.locator("#status")).toContainText("2 online");
    await go(other, "Whispering Forest");
    const guestHint = other.locator("#moonfall");
    await expect(guestHint).toContainText("Bridge 0/3");
    await other.keyboard.down("ArrowRight");
    await expect(other.locator("#position")).toHaveText("X 1272", {
      timeout: 7000,
    });
    await other.keyboard.up("ArrowRight");
    await other.screenshot({ path: snapshot("new-arrival.png") });
    await expect(guestHint).toContainText("Back to the logs");
    const guestShot = (name: string) => snapshot(`guest-${name}`);
    await beam(other, 1, guestShot);
    await expect(hint).toContainText("Bridge complete");
    await beam(other, 2, guestShot);
    await beam(other, 3, guestShot);
    await expect(guestHint).toContainText("Bridge complete");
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
    await expect(page.locator("#quests")).toContainText(
      "Build your own bridge"
    );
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
    await other.keyboard.press("m");
    await expect(other.locator("#atlas")).toBeVisible();
    await expect(
      other.locator("#atlas .route").filter({ hasText: "Bell Moonstone" })
    ).toHaveCount(0);
    await other.keyboard.press("Escape");
    await go(page, "Bell Moonstone");
    await expect(page.locator("#position")).toHaveText("X 1736");
    await walk(other, 1736);
    await expect(
      other.getByRole("button", { name: "Ring star bell" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Ring star bell" }).tap();
    await expect(guestHint).toContainText(
      "Ring the bell to face your Starwarden"
    );
    // Sample the middle of the one-shot PixelFX shower.
    await page.waitForTimeout(720);
    await page.screenshot({ path: info.outputPath("fall.png") });
    await expect(hint).toContainText("Starwarden");
    await Promise.all([walk(page, 1852), walk(other, 1852)]);
    await page.screenshot({ path: info.outputPath("guardian.png") });
    await other.locator("#attack").tap();
    await expect(other.locator("#attack")).toBeDisabled();
    await expect(other.locator("#attack")).toBeEnabled();
    await expect(hint).toContainText("Starwarden 22/22");
    await fight(page);
    await expect(hint).toContainText("Collect the fragment");
    await expect(other.locator("#hp")).toHaveJSProperty("value", 100);
    await walk(other, 1976);
    await expect(other.locator("#trail")).toBeHidden();
    await expect(guestHint).toContainText("Ring the bell");
    await walk(other, 1736);
    await other.getByRole("button", { name: "Ring star bell" }).tap();
    await expect(guestHint).toContainText("Starwarden 22/22", {
      timeout: 7000,
    });
    await expect(hint).toContainText("Collect the fragment");
    await page.setViewportSize({ width: 390, height: 844 });
    await walk(page, 1976);
    await page.screenshot({ path: info.outputPath("afterglow.png") });
    await page.getByRole("button", { name: "Collect fragment" }).tap();
    await expect(hint).toContainText("Starbloom unlocked");
    await go(page, "Bell Moonstone");
    await expect(page.locator("#position")).toHaveText("X 1736");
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
