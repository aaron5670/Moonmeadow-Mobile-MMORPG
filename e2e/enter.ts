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

export async function watchRoom(page: Page) {
  await page.addInitScript(() => {
    const { send } = WebSocket.prototype;
    let room: WebSocket | undefined;
    WebSocket.prototype.send = function (data) {
      if (new URL(this.url).searchParams.has("sessionId")) {
        room = this;
      }
      send.call(this, data);
    };
    window.addEventListener("drop-room", () => room?.close(4010));
  });
}
