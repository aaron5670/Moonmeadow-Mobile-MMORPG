import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

const block = /^Block P/u;
const unblock = /^Unblock P/u;

test("Players blocks nearby signals privately and can unblock after rotation", async ({
  page,
  browser,
}, info) => {
  const second = await browser.newPage({
    hasTouch: true,
    locale: "nl-NL",
    viewport: { width: 320, height: 640 },
  });
  try {
    await Promise.all([enter(page), enter(second)]);
    await second.getByRole("button", { name: "Game menu" }).tap();
    await second.getByRole("button", { name: "Players", exact: true }).tap();
    const panel = second.getByRole("dialog", { name: "Players" });
    await expect(panel).toContainText("Blocking ends visits");
    await expect(panel.getByRole("heading", { name: "Nearby" })).toBeVisible();
    await second.screenshot({ path: info.outputPath("players-tall.png") });
    await panel.getByRole("button", { name: block }).tap();
    await expect(panel.getByRole("status")).toContainText("blocked.");
    await second.setViewportSize({ width: 640, height: 320 });
    await expect(panel.getByRole("button", { name: unblock })).toHaveCSS(
      "white-space",
      "nowrap"
    );
    await second.screenshot({ path: info.outputPath("players-wide.png") });
    await page.keyboard.press("v");
    await page.keyboard.press("1");
    await expect(page.locator("#signal-text")).toContainText("Help here");
    await expect(second.locator("#signal-text")).toBeEmpty();
    await expect(page.locator("#signal-text")).toBeEmpty();
    await expect(second.locator("#signal-text")).toBeEmpty();
    await panel.getByRole("button", { name: unblock }).press("Enter");
    await expect(panel.getByRole("status")).toContainText("unblocked.");
    await second.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    expect(await second.pageErrors()).toEqual([]);
  } finally {
    await second.close();
  }
});
