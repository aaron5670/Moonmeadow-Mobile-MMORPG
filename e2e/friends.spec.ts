import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

const add = /^Add friend P/u;
const accept = /^Accept friend P/u;
const meet = /^Meet P/u;
const remove = /^Remove P/u;

test("friends control presence and consent to a party", async ({
  page,
  browser,
}, info) => {
  const second = await browser.newPage({
    locale: "nl-NL",
    hasTouch: true,
    viewport: { width: 320, height: 640 },
  });
  try {
    await Promise.all([enter(page), enter(second)]);
    await Promise.all(
      [page, second].map(async (player) => {
        await player.getByRole("button", { name: "Game menu" }).tap();
        await player
          .getByRole("button", { name: "Players", exact: true })
          .tap();
      })
    );
    await page.getByRole("button", { name: add }).press("Enter");
    await expect(second.locator("#friends")).toContainText(
      "wants to be friends."
    );
    await second.getByRole("button", { name: accept }).tap();
    await expect(page.locator("#friend-message")).toHaveText("Friend added.");
    await expect(second.locator("#friends")).toContainText("Online");
    await second.screenshot({ path: info.outputPath("friends-tall.png") });
    await second.getByRole("button", { name: "Hide online status" }).tap();
    await expect(page.locator("#friends")).toContainText("Unavailable");
    await expect(page.getByRole("button", { name: meet })).toHaveCount(0);
    await second.setViewportSize({ width: 640, height: 320 });
    await second
      .getByRole("button", { name: "Show online status" })
      .scrollIntoViewIfNeeded();
    await second.screenshot({ path: info.outputPath("friends-wide.png") });
    await second.getByRole("button", { name: "Show online status" }).tap();
    await page.getByRole("button", { name: meet }).tap();
    await second
      .locator("#party")
      .getByRole("button", { name: "Accept" })
      .tap();
    await expect(page.locator("#party li")).toHaveCount(2);
    await second.getByRole("button", { name: remove }).press("Enter");
    await expect(page.locator("#friends")).toContainText("Friends · 0");
    await expect(second.locator("#friend-message")).toHaveText(
      "Friend removed."
    );
    expect(await page.pageErrors()).toEqual([]);
    expect(await second.pageErrors()).toEqual([]);
  } finally {
    await second.close();
  }
});
