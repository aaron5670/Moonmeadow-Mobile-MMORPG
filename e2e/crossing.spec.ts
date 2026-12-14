import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

async function site(page: Page) {
  await page.locator("#travel").tap();
  await page
    .locator("#atlas .route")
    .filter({ hasText: "Willowbrook crossing" })
    .tap();
  await expect(page.locator("#atlas")).toBeHidden();
}
async function walk(page: Page, x: number, key: string) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ target, left }) => {
        const pos = Number(
          document.querySelector("#position")?.textContent?.slice(2)
        );
        return left ? pos <= target + 6 : pos >= target - 6;
      },
      { target: x, left: key === "ArrowLeft" },
      { timeout: 6000 }
    );
  } finally {
    await page.keyboard.up(key);
  }
}
async function wood(page: Page, x: number) {
  await walk(page, x, "ArrowLeft");
  const button = page.locator("#gather");
  await expect(button).toHaveText("Gather wood");
  await page.keyboard.press("e");
  await expect(button).toHaveText("Pick up wood");
  await button.tap();
  await expect(button).toBeHidden();
}
async function strike(page: Page) {
  await page.keyboard.press("j");
  await expect(page.locator("#attack")).toBeDisabled();
  await page.waitForFunction(() => document.querySelector("#attack:enabled"));
}
async function claim(page: Page) {
  await page.locator("#journal").tap();
  await page.getByRole("button", { name: "Chronicle" }).tap();
  const claimButton = page.getByRole("button", { name: "Claim journal seal" });
  await claimButton.tap();
  await expect(page.locator("#quests")).toContainText("Moonstone seals · 1");
  await expect(claimButton).toBeHidden();
}
async function guardian(page: Page, second: Page, info: TestInfo) {
  const pair = [page, second];
  await Promise.all(pair.map((f) => walk(f, 6656, "ArrowRight")));
  await second.getByRole("button", { name: "Ring hill bell" }).tap();
  await expect(page.locator("#moonfall")).toContainText("Gather at the bell");
  await expect(second.locator("#moonfall")).toContainText("A star falls");
  await Promise.all([
    walk(page, 6716, "ArrowRight"),
    walk(second, 6600, "ArrowLeft"),
  ]);
  await Promise.all(
    pair.map((f) =>
      expect(f.locator("#moonfall")).toContainText("Starwarden · 20/20 HP")
    )
  );
  await second.getByRole("button", { name: "Light beacon" }).tap();
  await expect(second.locator("#moonfall")).toContainText(
    "Shelter lit · Credited"
  );
  await expect(page.locator("#moonfall")).not.toContainText("Credited");
  await strike(page);
  await Promise.all(
    pair.map((f) => expect(f.locator("#moonfall")).toContainText("19/20 HP"))
  );
  await expect(page.locator("#moonfall")).toContainText(
    "Wave incoming! · Credited"
  );
  await page.screenshot({ path: info.outputPath("guardian-wide.png") });
  await second.screenshot({ path: info.outputPath("guardian-tall.png") });
  // Each attack depends on the preceding cooldown being released.
  for (let i = 0; i < 19; i += 1) {
    if (i === 9) {
      // biome-ignore lint/performance/noAwaitInLoops: Heal following two waves.
      await page.keyboard.press("h");
    }
    await strike(page);
  }
  await Promise.all(
    pair.map((f) =>
      expect(f.locator("#moonfall")).toContainText("Guardian defeated!")
    )
  );
  await Promise.all(pair.map((f) => walk(f, 6456, "ArrowLeft")));
}
test("a public crossing opens for a second player without personal construction", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(90_000);
  const second = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    await enter(page);
    await enter(second);
    await site(page);
    await second.locator("#travel").tap();
    const route = second
      .locator("#atlas .route")
      .filter({ hasText: "Willowbrook crossing" });
    await expect(route).toContainText(
      "Shared 0/3 · Gather 1 wood at the crossing"
    );
    await expect(page.locator("#moonfall")).toContainText(
      "Gather wood from the trees"
    );
    await wood(page, 3048);
    await wood(page, 3000);
    await wood(page, 2952);
    await walk(page, 3128, "ArrowRight");
    const fit = page.getByRole("button", { name: "Fit 1 wood" });
    await expect(fit).toBeVisible();
    await page.keyboard.press("r");
    await expect(route).toContainText("Shared 1/3");
    await page.screenshot({ path: info.outputPath("crossing-partial.png") });
    await fit.tap();
    await expect(route).toContainText("Shared 2/3");
    await route.tap();
    await expect(second.locator("#moonfall")).toContainText(
      "Willowbrook crossing · 2/3"
    );
    await fit.tap();
    await expect(second.locator("#moonfall")).toContainText("Crossing open");
    await walk(second, 3272, "ArrowRight");
    await expect(second.locator("#moonfall")).toContainText(
      "A fallen star glows"
    );
    await page.screenshot({ path: info.outputPath("crossing-open.png") });
    await second.screenshot({ path: info.outputPath("crossing-lookout.png") });
    await second.getByRole("button", { name: "Moonstone Hill" }).tap();
    await expect(second.locator("#moonfall")).toContainText("Moonstone Hill");
    await walk(page, 3272, "ArrowRight");
    await page.keyboard.press("r");
    await expect(page.locator("#moonfall")).toContainText("Moonstone Hill");
    await expect(page.locator("#status")).toHaveText("2 online");
    await expect(second.locator("#status")).toHaveText("2 online");
    await page.screenshot({ path: info.outputPath("hill-wide.png") });
    await second.screenshot({ path: info.outputPath("hill-tall.png") });
    await guardian(page, second, info);
    await expect(page.locator("#trail")).toBeEnabled();
    await page.keyboard.press("r");
    await expect(page.locator("#position")).toHaveText("X 3432");
    await second.locator("#trail").tap();
    await expect(second.locator("#position")).toHaveText("X 3432");
    await page.screenshot({ path: info.outputPath("village-star.png") });
    await Promise.all([claim(page), claim(second)]);
    await second.screenshot({ path: info.outputPath("chronicle-tall.png") });
    await page.screenshot({ path: info.outputPath("chronicle-wide.png") });
    await second
      .locator("#quests")
      .getByRole("button", { name: "Close" })
      .tap();
    const observer = await browser.newPage({ hasTouch: true });
    try {
      await enter(observer);
      await observer.locator("#journal").tap();
      await observer.getByRole("button", { name: "Chronicle" }).tap();
      await expect(observer.locator("#quests")).toContainText(
        "The Starwarden fell."
      );
      await expect(observer.locator("#quests")).toContainText(
        "Light the beacon or strike the guardian"
      );
      await expect(
        observer.getByRole("button", { name: "Claim journal seal" })
      ).toBeHidden();
    } finally {
      await observer.close();
    }
    await second.locator("#travel").tap();
    await expect(second.locator("#atlas")).toContainText(
      "Your bridge · 0/3 spans"
    );
    await second
      .locator("#atlas .route")
      .filter({ hasText: "Trail sign · Survey stones" })
      .tap();
    await expect(second.locator("#atlas")).toBeHidden();
  } finally {
    await second.close();
  }
});
