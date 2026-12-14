import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

test("chat isolates movement, touch and composition, then opens the received message for review", async ({
  page,
  browser,
}, info) => {
  const reader = await browser.newPage({
    locale: "nl-NL",
    hasTouch: true,
    viewport: { width: 320, height: 640 },
  });
  try {
    await Promise.all([enter(page), enter(reader)]);
    const position = page.locator("#position");
    await expect(position).toHaveAttribute("data-grounded", "true");
    const start = await position.textContent();
    await page.keyboard.down("d");
    await expect(position).not.toHaveText(start ?? "");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.keyboard.press("c");
    const input = page.getByRole("textbox", { name: "Message", exact: true });
    await expect(input).toBeFocused();
    await reader.getByRole("button", { name: "Game menu" }).tap();
    await reader.getByRole("button", { name: "Chat (C)" }).tap();
    await expect(reader.locator("#chat-title")).toHaveText("Chat · Test only");
    await expect(reader.locator("#chat-channel option:checked")).toHaveText(
      "Local · Nearby players"
    );
    const stopped = await position.textContent();
    await page.setViewportSize({ width: 640, height: 320 });
    await page.keyboard.type("ad wj rq", { delay: 40 });
    await page.keyboard.press("Space");
    await expect(input).toHaveValue("ad wj rq ");
    await expect(position).toHaveText(stopped ?? "");
    await expect(position).toHaveAttribute("data-grounded", "true");
    await input.dispatchEvent("compositionstart");
    await page.keyboard.insertText("月");
    await input.press("Enter");
    await input.dispatchEvent("compositionend");
    await expect(input).toHaveValue("ad wj rq 月");
    await page.keyboard.insertText(" <b>Lantern</b>");
    await input.press("Enter");
    const received = reader.locator("#chat-log");
    await expect(received).toContainText("ad wj rq 月 <b>Lantern</b>");
    await expect(received.locator("b")).toHaveCount(0);
    await expect(received.locator("bdi")).toHaveCount(1);
    await reader.screenshot({ path: info.outputPath("chat-tall.png") });
    await reader.getByRole("textbox", { name: "Message", exact: true }).tap();
    await reader.setViewportSize({ width: 320, height: 265 });
    await reader.keyboard.insertText("Meet at the bridge");
    await reader.getByRole("button", { name: "Send", exact: true }).tap();
    await expect(page.locator("#chat-log")).toContainText("Meet at the bridge");
    await page.getByRole("combobox", { name: "Send to" }).selectOption("party");
    await expect(page.locator("#chat-channel option:checked")).toHaveText(
      "Party · Members only"
    );
    await page.screenshot({ path: info.outputPath("chat-wide.png") });
    await input.fill("Party only");
    await input.press("Enter");
    await expect(page.locator("#chat-status")).toHaveText(
      "Join a party first."
    );
    await page.keyboard.press("Escape");
    await expect(page.locator("#chat")).not.toBeVisible();
    await reader.setViewportSize({ width: 320, height: 640 });
    await reader.getByRole("button", { name: "Report or mute" }).tap();
    await expect(reader.locator("#safety")).toContainText(
      "local · ad wj rq 月 <b>Lantern</b>"
    );
    await reader.getByRole("button", { name: "Report", exact: true }).tap();
    await expect(reader.locator("#safety-message")).toHaveText(
      "Report received."
    );
    await expect(position).toHaveText(stopped ?? "");
    await page.keyboard.up("d");
    await page.keyboard.down("a");
    await expect(position).not.toHaveText(stopped ?? "");
    await page.keyboard.up("a");
    expect(await page.pageErrors()).toEqual([]);
    expect(await reader.pageErrors()).toEqual([]);
  } finally {
    await reader.close();
  }
});
