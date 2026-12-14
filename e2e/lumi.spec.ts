import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

test.use({ locale: "nl-NL" });
for (const [action, memory] of [
  ["Offer food", "Lumi brings you a berry."],
  ["Wait quietly", "Lumi sits quietly beside you."],
  ["Inspect the reflection", "Lumi taps your reflection."],
] as const) {
  test(`Lumi remembers after skipping · ${action}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enter(page);
    await page.locator("#skip-star").tap();
    await expect(page.locator("#origin")).toBeHidden();
    const journal = page.locator("#quests");
    const button = (name: string) =>
      journal.getByRole("button", { name, exact: true });
    await page.keyboard.press("q");
    await button("Lumi").tap();
    await expect(journal).toContainText("How will you say hello?");
    await page.screenshot({ path: info.outputPath("lumi-choice.png") });
    await expect(page.locator("#position")).toHaveText("X 4104");
    if (action === "Wait quietly") {
      await button(action).press("Enter");
    } else {
      await button(action).tap();
    }
    await expect(journal).toContainText(memory);
    await expect(journal).toContainText("hidden trail of silver prints");
    await expect(journal).toContainText(
      "Who still rings the bell in the city beneath the pond?"
    );
    await page.setViewportSize({ width: 844, height: 390 });
    await page.screenshot({ path: info.outputPath("lumi-memory.png") });
    await button("Close").tap();
    await page.keyboard.press("m");
    await page
      .locator("#atlas .route")
      .filter({ hasText: "Moon Market" })
      .tap();
    await expect(page.locator("#position")).toHaveText("X 3816");
    await expect(page.locator("#origin")).toBeHidden();
    await expect(page.locator("#atlas")).toBeHidden();
    await page.keyboard.press("q");
    await button("Lumi").tap();
    await expect(journal).toContainText(memory);
    await button("Close").tap();
    await expect(page.locator("#travel")).toBeVisible();
    await page.keyboard.press("m");
    await page.locator("#atlas .route").filter({ hasText: "Moonmeadow" }).tap();
    await expect(page.locator("#atlas")).toBeHidden();
    await expect(page.locator("#origin-lead")).toHaveText(memory);
    await page.screenshot({ path: info.outputPath("lumi-return.png") });
    await page.reload();
    await page.getByRole("button", { name: "Continue" }).tap();
    await expect(page.locator("#journal")).toBeEnabled({ timeout: 20_000 });
    await expect(page.locator("#travel")).toBeVisible();
    await page.keyboard.press("q");
    await button("Lumi").tap();
    await expect(button(action)).toHaveCount(0);
    await expect(journal).toContainText(memory);
    await button("All quests").tap();
    await expect(button("Resume")).toBeVisible();
  });
}
