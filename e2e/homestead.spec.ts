import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };
function atlas(page: Page) {
  const dialog = page.locator("#atlas");
  const button = (name: string) =>
    dialog.getByRole("button", { name, exact: true });
  const route = (title: string) =>
    dialog.locator(".route").filter({ hasText: title });
  const search = async (name: string) => {
    const input = dialog.getByRole("searchbox", { name: "Exact player name" });
    await input.fill(name);
    await input.press("Enter");
  };
  return { dialog, button, route, search };
}

test("Lantern Walk, public visits and a private gate", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  const visitor = await browser.newPage({
    locale: "nl-NL",
    hasTouch: true,
    viewport: portrait,
  });
  page.on("pageerror", (error) => errors.push(error.message));
  visitor.on("pageerror", (error) => errors.push(error.message));
  const owner = atlas(page);
  const guest = atlas(visitor);
  await enter(page);
  await enter(visitor);
  await expect(page.locator("#status")).toHaveText("2 online");
  await page.keyboard.press("m");
  await expect(owner.route("Start my homestead")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(owner.dialog).toContainText(
    "Anyone can visit, even when you’re away. Only you can make changes."
  );
  await expect(owner.button("Public")).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize(portrait);
  await expect(owner.button("Public")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: info.outputPath("create.png") });
  await owner.button("Create and travel").tap();
  const address = page.locator("#home-location");
  await expect(address).toContainText("’s farm · Public");
  const name = (await address.innerText()).split("’s farm")[0] ?? "";
  expect(name).toBeTruthy();
  await expect(visitor.locator("#status")).toHaveText("1 online");
  await page.keyboard.press("m");
  await owner.route("Home settings").tap();
  await owner.button("Cherry").tap();
  await owner.button("Save motif").tap();
  await expect(owner.dialog).toContainText("Home settings saved.");
  await page.keyboard.press("Escape");
  await visitor.locator("#travel").tap();
  await guest.route("Visit homes").tap();
  await guest.button("Random").tap();
  await expect(guest.dialog.locator(".farm-line")).toHaveCount(1);
  await guest.search(name.slice(0, -1));
  await expect(guest.dialog).toContainText("This home is unavailable.");
  await guest.search(name.toLowerCase());
  await expect(guest.dialog).toContainText("Cherry lantern");
  await guest.button(`Pin ${name}`).tap();
  await expect(guest.button(`Unpin ${name}`)).toBeVisible();
  await guest.button("Favorites").tap();
  await expect(guest.button(`Unpin ${name}`)).toBeVisible();
  await visitor.screenshot({ path: info.outputPath("favorites.png") });
  await visitor.keyboard.press("Escape");
  await expect(visitor.locator("#atlas")).toBeHidden();
  await visitor.setViewportSize(landscape);
  await visitor.keyboard.press("m");
  await guest.route("Lantern Walk").tap();
  await expect(visitor.locator("#tend")).toHaveText("Lantern Walk");
  await visitor.keyboard.press("g");
  await expect(guest.route("Visit homes")).toBeVisible();
  await visitor.keyboard.press("Escape");
  // The pinned lanterns arrive separately from the gate. Probe the actual
  // Phaser hit area so the tap never races the directory response.
  await expect
    .poll(async () => {
      await visitor.mouse.move(290, 143);
      return visitor
        .locator("canvas")
        .evaluate((canvas) => getComputedStyle(canvas).cursor);
    })
    .toBe("pointer");
  await visitor.screenshot({ path: info.outputPath("gate.png") });
  await visitor.touchscreen.tap(290, 143);
  await expect(guest.dialog).toContainText("Cherry lantern");
  await guest.button("Visit").tap();
  const visiting = visitor.locator("#home-location");
  await expect(visiting).toHaveText(`Visiting ${name}’s farm`);
  await expect(page.locator("#status")).toHaveText("2 online");
  await expect(visitor.locator("#attack")).toBeHidden();
  await expect(visitor.locator("#gather")).toBeHidden();
  await visitor.keyboard.press("i");
  await expect(visitor.locator("#inventory")).toBeVisible();
  await expect(visitor.locator("#make")).toBeHidden();
  await expect(visitor.locator("#pack")).toBeHidden();
  await expect(visitor.locator("#gear")).toBeHidden();
  await visitor.keyboard.press("Escape");
  await visitor.keyboard.press("q");
  await expect(visitor.locator("#quests")).toContainText("Quest journal");
  await visitor.keyboard.press("Escape");
  await visitor.keyboard.press("g");
  await expect(guest.dialog).toContainText(
    "Only the owner can make changes here."
  );
  await expect(guest.dialog).not.toContainText("Tend farm");
  await expect(guest.dialog).not.toContainText("Home settings");
  await visitor.keyboard.press("Escape");
  await visitor.getByRole("button", { name: "Jump" }).tap();
  await expect(visitor.locator("#position")).toHaveAttribute(
    "data-grounded",
    "false"
  );
  await expect(visitor.locator("#position")).toHaveAttribute(
    "data-grounded",
    "true"
  );
  await page.keyboard.press("g");
  await owner.button("Plant carrot in left bed").tap();
  await owner.button("Water · 8s").tap();
  await expect(owner.dialog).toContainText("Watered.");
  await page.keyboard.press("Escape");
  await visitor.screenshot({ path: info.outputPath("visiting.png") });
  await page.keyboard.press("m");
  await owner.route("Home settings").tap();
  await owner.button("Make private").tap();
  await expect(owner.dialog).toContainText(
    "Current visitors will return to Willowbrook."
  );
  await page.screenshot({ path: info.outputPath("close-gate.png") });
  await owner.button("Confirm").tap();
  await expect(address).toContainText("Private");
  await expect(visiting).toBeEmpty();
  await expect(visitor.locator("#notice")).toContainText(
    "This visit has ended."
  );
  await expect(visitor.locator("#travel")).toBeVisible();
  await visitor.keyboard.press("m");
  await guest.route("Visit homes").tap();
  await guest.search(name);
  await expect(guest.dialog).toContainText("This home is unavailable.");
  await guest.button("Favorites").tap();
  await expect(guest.dialog).toContainText("Pin a public home");
  await owner.button("Make public").tap();
  await expect(address).toContainText("Public");
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  await owner.route("Return to Willowbrook").tap();
  await expect(page.locator("#status")).toHaveText("2 online");
  await guest.search(name);
  await guest.button("Visit").tap();
  await expect(visiting).toContainText(name);
  await visitor.locator("#tend").tap();
  await expect(visitor.locator("#status")).toHaveText("2 online");
  await expect(visiting).toBeEmpty();
  await visitor.close();
  expect(errors).toEqual([]);
});

test("owner can craft, place and pack a banner beyond the cottage", async ({
  page,
}, info) => {
  await enter(page);
  const gather = page.locator("#gather");
  await expect(gather).toHaveText("Gather plant fiber");
  await gather.tap();
  await expect(gather).toHaveText("Pick up plant fiber");
  await gather.tap();
  await expect(page.locator("#hotbar button").nth(1)).toHaveText("1");
  const owner = atlas(page);
  await page.keyboard.press("m");
  await owner.route("Start my homestead").tap();
  await owner.button("Private").tap();
  await owner.button("Create and travel").tap();
  await expect(page.locator("#tend")).toHaveText("Tend farm");
  await page.keyboard.press("i");
  await page.locator("#make").tap();
  await page.getByRole("button", { name: "Craft banner" }).tap();
  await expect(page.locator("#work-message")).toHaveText("Banner crafted.");
  await page.keyboard.press("Escape");
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(
    () =>
      Number(document.querySelector("#position")?.textContent?.slice(2)) < 376
  );
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.press("i");
  await page.locator("#make").tap();
  await page.getByRole("button", { name: "Place banner here" }).tap();
  await expect(page.locator("#inventory")).toBeHidden();
  await page.screenshot({ path: info.outputPath("banner.png") });
  await page.keyboard.press("i");
  await expect(page.locator("#pack")).toHaveText("Pack up banner");
  await page.locator("#pack").tap();
  await expect(page.locator("#inventory")).toBeHidden();
  await page.keyboard.press("i");
  await page.locator("#make").tap();
  await expect(
    page.getByRole("button", { name: "Place banner here" })
  ).toBeVisible();
});

test("a furnished cottage, personal storage, animals and shared extra rooms", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(75_000);
  const visitor = await browser.newPage({ viewport: portrait, hasTouch: true });
  const errors: string[] = [];
  for (const client of [page, visitor]) {
    client.on("pageerror", (error) => errors.push(error.message));
  }
  const owner = atlas(page);
  const guest = atlas(visitor);
  await enter(page);
  await enter(visitor);
  await page.keyboard.press("m");
  await owner.route("Start my homestead").tap();
  await owner.button("Create and travel").tap();
  const address = page.locator("#home-location");
  await expect(address).toContainText("’s farm · Public");
  const name = (await address.innerText()).split("’s farm")[0] ?? "";
  await page.keyboard.press("g");
  await owner.button("Plant carrot in left bed").tap();
  await owner.button("Water · 8s").tap();
  await owner.button("Plant carrot in right bed").tap();
  await owner.button("Water · 8s").tap();
  await owner.button("Animals").tap();
  await owner.button("Adopt hen").tap();
  await owner.button("Adopt sheep").tap();
  await expect(owner.dialog).toContainText("Sheep adopted.");
  await page.keyboard.press("Escape");
  await visitor.keyboard.press("m");
  await guest.route("Visit homes").tap();
  await guest.search(name);
  await guest.button("Visit").tap();
  const visiting = visitor.locator("#home-location");
  await expect(visiting).toContainText(name);
  await visitor.keyboard.press("g");
  await guest.route("Enter cottage").tap();
  await expect(visiting).toContainText("Hearth");
  await visitor.locator("#tend").tap();
  await expect(guest.dialog).toContainText(
    "Only the owner can make changes here."
  );
  await expect(guest.button("Chest")).toHaveCount(0);
  await visitor.keyboard.press("Escape");
  await page.screenshot({ path: info.outputPath("pasture.png") });
  const harvest = async (bed: string) => {
    await page.keyboard.press("g");
    await owner.dialog
      .locator(".farm-line")
      .filter({ hasText: bed })
      .getByRole("button", { name: "Harvest ×2" })
      .tap({ timeout: 15_000 });
    await expect(owner.dialog).toBeHidden();
  };
  await harvest("Left");
  await harvest("Right");
  await page.keyboard.press("g");
  await owner.button("Animals").tap();
  await owner.button("Feed carrot").tap();
  await expect(owner.dialog).toContainText("Hen fed.");
  await owner.button("Garden").tap();
  await owner.button("Enter cottage").tap();
  await expect(address).toContainText("Hearth");
  await page.keyboard.press("g");
  await owner.button("Chest").tap();
  await owner.button("Store carrot").tap();
  await expect(owner.dialog).toContainText("Bag ×2 · Chest ×1");
  await owner.button("Take carrot").tap();
  await expect(owner.dialog).toContainText("Bag ×3 · Chest ×0");
  await owner.button("Rooms").tap();
  await owner.button("Build Sunroom").tap();
  await expect(owner.button("Go to Sunroom")).toBeVisible();
  await owner.button("Finishes").tap();
  await owner.button("Lagoon").tap();
  await expect(owner.button("Lagoon")).toHaveAttribute("aria-pressed", "true");
  await owner.button("Rosewood").tap();
  await expect(owner.button("Rosewood")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await page.screenshot({ path: info.outputPath("finishes.png") });
  await owner.button("Furniture").tap();
  await page.setViewportSize(portrait);
  await owner.button("Spot 3 · empty").tap();
  await page.screenshot({ path: info.outputPath("furniture.png") });
  await owner.button("Sofa").tap();
  await expect(owner.dialog).toBeHidden();
  await page.setViewportSize(landscape);
  await visitor.keyboard.press("g");
  await expect(guest.button("Go to Sunroom")).toBeVisible();
  await visitor.keyboard.press("Escape");
  await visitor.screenshot({ path: info.outputPath("hearth-portrait.png") });
  await page.screenshot({ path: info.outputPath("hearth-landscape.png") });
  await visitor.keyboard.press("g");
  await guest.button("Go to Sunroom").tap();
  await expect(visiting).toContainText("Sunroom");
  await page.keyboard.press("g");
  await owner.button("Go to Sunroom").tap();
  await expect(address).toContainText("Sunroom");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator("#position")).toHaveText("X 618");
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("Space");
  await expect(page.locator("#position")).toHaveAttribute(
    "data-grounded",
    "false"
  );
  await expect(page.locator("#position")).toHaveAttribute(
    "data-grounded",
    "true"
  );
  await page.keyboard.press("g");
  await owner.button("Leave cottage").tap();
  await expect(address).not.toContainText("Sunroom");
  await page.keyboard.press("g");
  await owner.button("Animals").tap();
  await owner.button("Collect egg").tap({ timeout: 16_000 });
  await expect(owner.dialog).toContainText("Egg collected.");
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  await owner.route("Home settings").tap();
  await owner.button("Make private").tap();
  await owner.button("Confirm").tap();
  await expect(visiting).toBeEmpty();
  await expect(visitor.locator("#notice")).toContainText(
    "This visit has ended."
  );
  await visitor.close();
  expect(errors).toEqual([]);
});
