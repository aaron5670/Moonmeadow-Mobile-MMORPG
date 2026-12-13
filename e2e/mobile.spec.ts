import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

test.use({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 393, height: 655 },
});

async function openGame(page: Page) {
  await enter(page);
  // Phaser loads the world assets before opening the guest session.
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 15_000,
  });
}

test("hold movement and tap Attack repeatedly without selecting, zooming or leaving movement stuck", async ({
  page,
}, info) => {
  await openGame(page);
  const attack = page.getByRole("button", { name: "Attack", exact: true });
  await expect(attack).toBeEnabled();
  const right = page.getByRole("button", { name: "Right" });
  await expect(right).toHaveCSS("user-select", "none");
  await expect(attack).toHaveCSS("touch-action", "none");
  await expect(page.locator("#heal")).toBeHidden();
  await expect(page.locator("#hotbar button:visible")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("phone.png") });
  const box = await right.boundingBox();
  const hit = await attack.boundingBox();
  if (!(box && hit)) {
    throw new Error("Missing controls");
  }
  const cdp = await page.context().newCDPSession(page);
  const move = { id: 1, x: box.x + 25, y: box.y + 25 };
  const action = { id: 2, x: hit.x + 27, y: hit.y + 27 };
  const position = page.locator("#position");
  const start = await position.textContent();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [move],
  });
  await expect(position).not.toHaveText(start ?? "");
  // Hold through the long-press interval before adding a second finger.
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
  expect(
    await right.evaluate((button) =>
      ["selectstart", "contextmenu"].every(
        (type) =>
          !button.dispatchEvent(
            new Event(type, { bubbles: true, cancelable: true })
          )
      )
    )
  ).toBe(true);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [move, action],
  });
  await expect(attack).toBeDisabled();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  // A real fast tap sequence includes taps while the button is disabled.
  for (let i = 0; i < 8; i += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: a tap must end before the next begins.
    await page.touchscreen.tap(action.x, action.y);
  }
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
  await expect(attack).toBeEnabled();
  const stopped = await position.textContent();
  await page.waitForTimeout(300);
  expect(await position.textContent()).toBe(stopped);
  await expect(page.locator("#nickname")).toBeHidden();
});

test("install metadata, menu and fullscreen keep the whole game visible", async ({
  page,
}, info) => {
  await openGame(page);
  const manifest = await page
    .locator('link[rel="manifest"]')
    .getAttribute("href");
  expect(manifest).toBe("/manifest.webmanifest");
  const response = await page.request.get(manifest ?? "");
  expect(await response.json()).toMatchObject({
    name: "Moonmeadow",
    scope: "/",
    start_url: "/",
    display: "fullscreen",
    orientation: "any",
    icons: expect.arrayContaining([
      expect.objectContaining({ sizes: "192x192" }),
      expect.objectContaining({ sizes: "512x512" }),
      expect.objectContaining({ purpose: "maskable" }),
    ]),
  });
  const menu = page.getByRole("button", { name: "Game menu" });
  await menu.tap();
  const panel = page.getByRole("dialog", { name: "Moonmeadow" });
  await expect(panel).toContainText("Add to Home Screen");
  await expect(panel).toContainText("1 online");
  await expect(panel.locator("#position")).toBeVisible();
  await page.screenshot({ path: info.outputPath("menu.png") });
  await page.getByRole("button", { name: "Enter fullscreen" }).tap();
  await expect(panel).toBeHidden();
  expect(
    await page.evaluate(
      () => document.fullscreenElement === document.documentElement
    )
  ).toBe(true);
  await expect(page.locator("#attack")).toBeInViewport();
  await menu.tap();
  await page.getByRole("button", { name: "Exit fullscreen" }).tap();
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
});

test("the installed app can retry an offline launch without caching guest requests", async ({
  page,
  context,
}) => {
  await openGame(page);
  // The dev server doesn't auto-register the production worker.
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle("Moonmeadow · Offline");
  await expect(
    page.getByText("Connect to the internet to play.")
  ).toBeVisible();
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
  await context.setOffline(false);
  await page.getByRole("link", { name: "Try again" }).tap();
  await page.locator("#continue").tap();
  await expect(page.locator("#attack")).toBeEnabled({ timeout: 15_000 });
});

test("mobile HUD fits narrow portrait and short landscape with safe areas", async ({
  page,
}, info) => {
  await openGame(page);
  await expect(page.locator("#travel")).toBeVisible();
  async function checkLayout(width: number, height: number, insets: string) {
    await page.setViewportSize({ width, height });
    await page
      .locator("html")
      .evaluate((root, styles) => root.setAttribute("style", styles), insets);
    const collisions = await page.evaluate(() => {
      const elements = Array.from(
        document.querySelectorAll<HTMLElement>(
          "#vitals, #play button:not(#edit)"
        )
      ).filter((node) => node.getClientRects().length);
      const issues: string[] = [];
      for (const [index, element] of elements.entries()) {
        const rect = element.getBoundingClientRect();
        if (
          rect.width < 44 ||
          rect.height < 44 ||
          rect.x < 0 ||
          rect.y < 0 ||
          rect.bottom > innerHeight ||
          rect.right > innerWidth
        ) {
          issues.push(element.id);
        }
        for (const other of elements.slice(index + 1)) {
          const next = other.getBoundingClientRect();
          if (
            rect.left < next.right &&
            rect.right > next.left &&
            rect.top < next.bottom &&
            rect.bottom > next.top
          ) {
            issues.push(`${element.id} and ${other.id}`);
          }
        }
      }
      return issues;
    });
    expect(collisions).toEqual([]);
    await expect(page.locator("canvas")).toHaveCSS("width", `${width}px`);
    await page.screenshot({ path: info.outputPath(`phone-${width}.png`) });
  }
  await checkLayout(320, 568, "");
  await checkLayout(393, 852, "--top:59px;--bottom:40px");
  await checkLayout(852, 333, "--left:59px;--right:59px;--bottom:27px");
  await page.getByRole("button", { name: "Backpack", exact: true }).tap();
  await expect(page.getByRole("dialog", { name: "Backpack" })).toBeInViewport({
    ratio: 1,
  });
});

test("rapid combat taps trigger a single click per available press and keep the original viewport", async ({
  page,
}) => {
  await openGame(page);
  const attack = page.locator("#attack");
  await expect(attack).toBeEnabled();
  await attack.evaluate((button) => {
    button.addEventListener("click", () =>
      button.setAttribute(
        "data-clicks",
        String(Number(button.getAttribute("data-clicks")) + 1)
      )
    );
  });
  const box = await attack.boundingBox();
  if (!box) {
    throw new Error("Missing Attack");
  }
  await attack.tap();
  await expect(attack).toBeDisabled();
  await expect(attack).toHaveAttribute("data-clicks", "1");
  for (let i = 0; i < 6; i += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: exercise consecutive taps during the cooldown.
    await page.touchscreen.tap(box.x + 32, box.y + 30);
  }
  await expect(attack).toBeEnabled();
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
  await page.getByRole("button", { name: "Jump" }).tap();
  await expect(page.locator("#position")).toHaveAttribute(
    "data-grounded",
    "false"
  );
});

test("a missing fullscreen API leaves installation instructions and a one-use install prompt", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: false });
  });
  await page.goto("/");
  await expect(page.locator("#guest")).toBeVisible();
  await page.evaluate(() => {
    const event = Object.assign(
      new Event("beforeinstallprompt", { cancelable: true }),
      {
        prompt: () => Promise.reject(new Error("Unavailable")),
      }
    );
    window.dispatchEvent(event);
  });
  await page.locator("#guest").tap();
  await page.locator("#nickname").fill("StarRunner");
  await page.locator("#save").tap();
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
  await expect(page.locator("#attack")).toBeEnabled();
  await page.getByRole("button", { name: "Game menu" }).tap();
  await expect(page.locator("#fullscreen")).toBeHidden();
  await page.locator("#install-help summary").tap();
  await expect(page.getByText("On iPhone,", { exact: false })).toBeVisible();
  await expect(page.getByText("On Android,", { exact: false })).toBeVisible();
  await expect(page.locator("#install-help")).toContainText(
    "An internet connection is required."
  );
  await page.getByRole("button", { name: "Install Moonmeadow" }).tap();
  await expect(page.locator("#install")).toBeHidden();
  await expect(page.locator("#display-message")).toHaveText(
    "Use your browser menu to install Moonmeadow."
  );
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.locator("#install-help")).toBeHidden();
});
