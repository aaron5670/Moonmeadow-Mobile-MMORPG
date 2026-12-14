import { expect, test } from "@playwright/test";
import { enter, watchRoom } from "./enter.js";

const invite = /^Invite P/u;
test("party invite, ready signal and roster survive a short reconnect", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(60_000);
  const second = await browser.newPage({
    hasTouch: true,
    viewport: { width: 320, height: 640 },
  });
  try {
    await watchRoom(second);
    await Promise.all([enter(page), enter(second)]);
    await page.getByRole("button", { name: "Game menu" }).tap();
    await page.getByRole("button", { name: "Players", exact: true }).tap();
    await page.getByRole("button", { name: invite }).press("Enter");
    await second.getByRole("button", { name: "Party invite" }).tap();
    const roster = second.locator("#party");
    await expect(roster).toContainText("invites you to a party.");
    await roster.getByRole("button", { name: "Accept" }).tap();
    await roster.getByRole("button", { name: "Ready" }).tap();
    await expect(page.locator("#party li").last()).toContainText("Ready");
    await expect(roster.getByRole("button", { name: "Disband" })).toHaveCount(
      0
    );
    await expect(
      roster.getByRole("button", { name: "Not ready" })
    ).toBeVisible();
    await second.screenshot({ path: info.outputPath("party-tall.png") });
    await second.evaluate(() => window.dispatchEvent(new Event("drop-room")));
    await expect(second.locator("#people")).toBeHidden();
    await expect(second.locator("#status")).toContainText("online", {
      timeout: 20_000,
    });
    await second.setViewportSize({ width: 640, height: 320 });
    await second.getByRole("button", { name: "Game menu" }).tap();
    await second.getByRole("button", { name: "Players", exact: true }).tap();
    await expect(
      roster.getByRole("button", { name: "Not ready" })
    ).toBeVisible();
    await second.screenshot({ path: info.outputPath("party-wide.png") });
    const leader = page.locator("#party");
    await leader.getByRole("button", { name: "Lantern Walk" }).tap();
    await leader.getByRole("button", { name: "Confirm trip" }).press("Enter");
    await expect(roster).toContainText("Lantern Walk · 1/2 confirmed");
    await roster
      .getByRole("button", { name: "Confirm trip" })
      .scrollIntoViewIfNeeded();
    await second.screenshot({ path: info.outputPath("party-trip.png") });
    await roster.getByRole("button", { name: "Confirm trip" }).tap();
    await Promise.all(
      [page, second].map(async (guest) => {
        await expect(guest.locator("#people")).toBeHidden();
        await expect(guest.locator("#options")).toBeHidden();
        await expect(guest.locator("#position")).toHaveText("X 3432");
        await guest.getByRole("button", { name: "Game menu" }).tap();
        await guest.getByRole("button", { name: "Players", exact: true }).tap();
        await expect(guest.locator("#party li")).toHaveCount(2);
      })
    );
    await page.getByRole("button", { name: "Disband" }).tap();
    await expect(second.locator("#party-message")).toHaveText("Party ended.");
    expect(await page.pageErrors()).toEqual([]);
    expect(await second.pageErrors()).toEqual([]);
  } finally {
    await second.close();
  }
});
