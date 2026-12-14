import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.use({ locale: "nl-NL" });
test("The Falling Star keeps every checkpoint across retry, skip, travel and replay", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let offline = true;
  let created = 0;
  await page.route("**/guest", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      if (offline) {
        offline = false;
        return route.abort();
      }
      if (request.postData()?.includes('"action":"guest"')) {
        created += 1;
      }
    }
    await route.continue();
  });
  await page.goto("/");
  await expect(page.locator("#star-hook")).toHaveText(
    "A star fell into the pond. The sky is empty."
  );
  await page.getByRole("button", { name: "Retry" }).tap();
  await page.getByRole("button", { name: "Play as guest" }).tap();
  const name = `F${randomUUID().slice(0, 8)}`;
  await page.locator("#nickname").fill(name);
  const slow = Promise.withResolvers<void>();
  const requested = Promise.withResolvers<void>();
  await page.route(
    "**/assets/star-fall.png",
    async (route) => {
      requested.resolve();
      await slow.promise;
      await route.continue();
    },
    { times: 1 }
  );
  const started = Date.now();
  await page.locator("#save").tap();
  await requested.promise;
  await expect(page.locator("#save")).toBeHidden();
  slow.resolve();
  const lead = page.locator("#origin-lead");
  const inspect = page.locator("#inspect-star");
  const resume = async () => {
    await page.reload();
    await expect(page.locator("#welcome")).toContainText(name);
    await page.getByRole("button", { name: "Continue" }).tap();
    await expect(page.locator("#journal")).toBeEnabled({ timeout: 20_000 });
  };
  await expect(lead).toHaveText("Jump (▲) by the pond star", {
    timeout: 20_000,
  });
  expect(Date.now() - started).toBeLessThan(60_000);
  await page.screenshot({ path: info.outputPath("pond-tall.png") });
  await resume();
  await expect(lead).toBeVisible();
  await page.locator("#skip-star").tap();
  await expect(page.locator("#origin")).toBeHidden();
  await page.keyboard.press("m");
  await page.locator("#atlas .route").filter({ hasText: "Moon Market" }).tap();
  await expect(page.locator("#position")).toHaveText("X 3816");
  await resume();
  await expect(page.locator("#origin")).toBeHidden();
  await page.keyboard.press("q");
  const journal = page.locator("#quests");
  const tap = async (label: string) =>
    journal.getByRole("button", { name: label, exact: true }).tap();
  await tap("Resume");
  await expect(journal.locator(".origin-page")).toContainText("Skip");
  await tap("Close");
  await page.keyboard.press("m");
  await page.locator("#atlas .route").filter({ hasText: "Moonmeadow" }).tap();
  await expect(lead).toHaveText("Jump (▲) by the pond star");
  await page.getByRole("button", { name: "Jump", exact: true }).tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(inspect).toBeVisible();
  await expect(page.locator("#position")).toHaveAttribute(
    "data-grounded",
    "true"
  );
  await expect(inspect).toBeVisible();
  await page.screenshot({ path: info.outputPath("pond-wide.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await resume();
  await expect(inspect).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.keyboard.press("t");
  await expect(lead).toContainText("Lumi watches the water.");
  await page.screenshot({ path: info.outputPath("pond-tiny.png") });
  await resume();
  await page.keyboard.press("q");
  await expect(journal).toContainText("The star sank beneath the pond.");
  await tap("Replay");
  await expect(journal.locator(".origin-page")).toContainText("Skip");
  await tap("Close");
  await page.keyboard.press("Space");
  await expect(inspect).toBeVisible();
  await inspect.tap();
  await expect(lead).toContainText("Lumi watches the water.");
  expect(created).toBe(1);
});
