import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

test("keyboard controls are available from the HUD, shortcut and phone menu", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await enter(page);
  const guide = page.getByRole("dialog", { name: "Keyboard controls" });
  await page.screenshot({ path: info.outputPath("controls-hud.png") });
  await page.getByRole("button", { name: "Controls", exact: true }).click();
  await expect(guide.locator("dt")).toHaveText([
    "Move left",
    "Move right",
    "Jump",
    "Attack",
    "Heal",
    "Drink potion",
    "Nearby signals",
    "Gather or pick up",
    "Talk",
    "Homestead",
    "Forest or dungeon action",
    "Pet your resting fox",
    "Open shop",
    "Leave shop",
    "Travel map",
    "Quest journal",
    "Backpack",
    "Material slots",
    "Show controls",
    "Close panel",
  ]);
  await expect(guide.locator("dd")).toHaveText([
    "A or ←",
    "D or →",
    "W or ↑ or Space",
    "J",
    "H",
    "P",
    "V then 1 – 3",
    "E",
    "T",
    "G",
    "R",
    "F",
    "B",
    "X",
    "M",
    "Q",
    "I",
    "1 – 4",
    "?",
    "Esc",
  ]);
  const position = page.locator("#position");
  const start = await position.textContent();
  await page.keyboard.down("d");
  await page.keyboard.press("i");
  await page.screenshot({ path: info.outputPath("controls-wide.png") });
  await page.keyboard.up("d");
  await expect(position).toHaveText(start ?? "");
  await expect(page.locator("#inventory")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(guide).toBeHidden();
  await page.keyboard.press("Shift+Slash");
  await expect(guide).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 375, height: 667 });
  await page.getByRole("button", { name: "Game menu" }).tap();
  await page.getByRole("button", { name: "Keyboard controls" }).tap();
  await expect(guide).toBeVisible();
  expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true
  );
  await page.screenshot({ path: info.outputPath("controls-phone.png") });
  await guide.getByText("Close panel").scrollIntoViewIfNeeded();
  await guide.getByRole("button", { name: "Close" }).tap();
  await expect(page.locator("#options")).toBeVisible();
});
