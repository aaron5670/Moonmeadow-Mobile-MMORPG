import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

test("a received signal can be muted and reported privately", async ({
  page,
  browser,
}, info) => {
  const reader = await browser.newPage({
    locale: "nl-NL",
    hasTouch: true,
    viewport: { width: 320, height: 640 },
  });
  try {
    await Promise.all([enter(page), enter(reader)]);
    await page.keyboard.press("v");
    await page.keyboard.press("1");
    await expect(reader.locator("#signal-text")).toContainText("Help here");
    await reader.getByRole("button", { name: "Game menu" }).tap();
    await reader.getByRole("button", { name: "Players", exact: true }).tap();
    await reader.locator("#safety summary").tap();
    const panel = reader.locator("#safety");
    await expect(panel).toContainText("Synthetic test only.");
    await expect(panel).toContainText("signal · help");
    await panel.getByRole("combobox").selectOption("Harassment");
    await panel
      .getByRole("button", { name: "Report", exact: true })
      .scrollIntoViewIfNeeded();
    await reader.screenshot({ path: info.outputPath("reports-tall.png") });
    await panel.getByRole("button", { name: "Report", exact: true }).tap();
    await expect(panel).toContainText("Report received.");
    await expect(panel).toContainText("Pending");
    await reader.setViewportSize({ width: 640, height: 320 });
    await panel
      .getByRole("button", { name: "Mute", exact: true })
      .press("Enter");
    await expect(panel).toContainText("Player muted for you.");
    await panel
      .getByRole("button", { name: "Unmute" })
      .scrollIntoViewIfNeeded();
    await reader.screenshot({ path: info.outputPath("reports-wide.png") });
    await panel.getByRole("button", { name: "Unmute" }).tap();
    await expect(panel).toContainText("Player unmuted.");
    expect(await reader.pageErrors()).toEqual([]);
  } finally {
    await reader.close();
  }
});
