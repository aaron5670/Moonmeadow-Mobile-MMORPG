import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

// Only empty forms may be captured. Never retain recovery responses in a trace.
test.use({ trace: "off", screenshot: "off", video: "off", locale: "nl-NL" });
test("an upgraded guest keeps the same name after recovery on another profile", async ({
  page,
  browser,
}, info) => {
  const name = `Rain${randomUUID().slice(0, 6)}`;
  const password = randomUUID();
  const next = randomUUID();
  const other = await browser.newPage({
    hasTouch: true,
    viewport: { width: 640, height: 320 },
    locale: "nl-NL",
  });
  try {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/");
    await page.locator("#guest").tap();
    await expect(page.locator("#permanent")).toContainText(
      "Losing browser data can lock you out."
    );
    await page.locator("#nickname").fill(name);
    await page.locator("#save").tap();
    await expect(page.locator("#status")).toHaveText("1 online", {
      timeout: 20_000,
    });
    await page.locator("#menu").tap();
    await expect(page.locator("#manage-code")).toBeHidden();
    await page.locator("#account-action").tap();
    await expect(page.locator("#hint")).toContainText("get a recovery code");
    await page.locator("#secret").fill(password);
    await page.locator("#confirm-access").tap();
    await page
      .getByRole("button", { name: "Recovery code", exact: true })
      .tap();
    await expect(page.locator("#rescue-help")).toContainText(
      "A new code replaces the old one."
    );
    await page.screenshot({ path: info.outputPath("recovery-tall.png") });
    await page.locator("#rescue-password").fill(password);
    await page.locator("#revoke-code").tap();
    await expect(page.locator("#rescue-result")).toHaveText(
      "Recovery code revoked."
    );
    await page.locator("#rescue-password").fill(password);
    await page.locator("#rescue-submit").tap();
    await page.locator("#rescue-done").waitFor();
    const code = await page.locator("#issued-code").innerText();
    await page.locator("#rescue-done").tap();
    await expect
      .poll(
        async () => (await page.locator("#issued-code").textContent())?.length
      )
      .toBe(0);
    await other.goto("/");
    await other.locator("#signin").tap();
    await other.getByRole("button", { name: "Use recovery code" }).tap();
    await expect(other.locator("#rescue-help")).toContainText(
      "signs you out on all devices"
    );
    await other.screenshot({ path: info.outputPath("recovery-wide.png") });
    await other.setViewportSize({ width: 320, height: 640 });
    await other.locator("#rescue-name").fill(name);
    await other.locator("#rescue-submit").tap();
    await expect(other.locator("#rescue-result")).toHaveText(
      "Check the username, recovery code and password length."
    );
    await other.locator("#rescue-code").evaluate((input, value) => {
      if (input instanceof HTMLInputElement) {
        input.value = value;
      }
    }, code);
    await other.locator("#rescue-password").fill(next);
    await other.locator("#rescue-password").press("Enter");
    await expect(other.locator("#hint")).toHaveText(
      "Password reset. Sign in with your new password."
    );
    await expect(page.locator("#status")).toHaveText("Playing elsewhere");
    await other.locator("#login-name").fill(name);
    await other.locator("#secret").fill(next);
    await other.locator("#confirm-access").tap();
    await expect(other.locator("#status")).toHaveText("1 online", {
      timeout: 20_000,
    });
    await expect(other.locator("#account-message")).toHaveText(
      `Signed in as ${name}`
    );
    await page.reload();
    await expect(page.locator("#signin")).toBeVisible();
  } finally {
    await page.close();
    await other.close();
  }
});
