import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.use({ trace: "off" });
test("upgrade a guest, reject a duplicate and sign in elsewhere", async ({
  page,
  browser,
}) => {
  const password = randomUUID();
  await page.goto("/");
  await page.locator("#guest").tap();
  await expect(page.locator("#nickname")).toHaveCSS("user-select", "text");
  await page.locator("#nickname").fill("MeadowFox");
  await page.locator("#save").tap();
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
  await page.locator("#menu").tap();
  await page.getByRole("button", { name: "Add password" }).tap();
  await page.locator("#secret").fill(password);
  await page.locator("#confirm-access").tap();
  await expect(page.locator("#account-message")).toHaveText(
    "Signed in as MeadowFox"
  );
  await page.getByRole("button", { name: "Sign out" }).tap();
  await expect(page.locator("#signin")).toBeVisible();
  const other = await browser.newPage({
    hasTouch: true,
    viewport: { width: 393, height: 655 },
  });
  await other.goto("/");
  await other.locator("#register").tap();
  await other.locator("#nickname").fill("meadowfox");
  await other.locator("#new-password").fill(randomUUID());
  await other.locator("#save").tap();
  await expect(other.locator("#feedback")).toHaveText(
    "That username is already taken."
  );
  await other.locator("#cancel").tap();
  await other.locator("#signin").tap();
  await other.locator("#login-name").fill("MEADOWFOX");
  await other.locator("#secret").fill(randomUUID());
  await other.locator("#confirm-access").tap();
  await expect(other.locator("#access-error")).toHaveText(
    "Incorrect username or password."
  );
  await other.locator("#secret").fill(password);
  await other.locator("#confirm-access").tap();
  await expect(other.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
  await expect(other.locator("#account-message")).toHaveText(
    "Signed in as MeadowFox"
  );
  await other.close();
});
test("register with a password and keep the chosen character", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.locator("#register").tap();
  await page.locator("#nickname").fill("MoonFinch");
  await page.getByRole("button", { name: "Braid" }).tap();
  await page.screenshot({ path: info.outputPath("register.png") });
  await page.locator("#new-password").fill(randomUUID());
  await page.locator("#save").tap();
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
  await expect(page.locator("#account-message")).toHaveText(
    "Signed in as MoonFinch"
  );
});
