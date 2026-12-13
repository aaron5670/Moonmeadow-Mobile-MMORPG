import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
export async function enter(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Play as guest" }).tap();
  await page.locator("#nickname").fill(`P${randomUUID().slice(0, 8)}`);
  await page.locator("#save").tap();
  await expect(page.locator("#status")).toContainText("online", {
    timeout: 20_000,
  });
}
