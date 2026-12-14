import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter } from "./enter.js";

// Listen at Phaser's real output, including the final mute and volume controls.
function listen() {
  const { connect } = GainNode.prototype;
  GainNode.prototype.connect = new Proxy(connect, {
    apply(target, node: GainNode, args: [AudioNode]) {
      if (args[0] === node.context.destination) {
        const meter = node.context.createAnalyser();
        node.connect(meter);
        const samples = new Float32Array(meter.fftSize);
        const measure = () => {
          meter.getFloatTimeDomainData(samples);
          const audible = samples.some((sample) => Math.abs(sample) > 0.0001);
          document.documentElement.setAttribute(
            "data-audible",
            String(audible)
          );
          if (audible) {
            document.documentElement.setAttribute("data-heard", "true");
          }
          requestAnimationFrame(measure);
        };
        requestAnimationFrame(measure);
      }
      return Reflect.apply(target, node, args);
    },
  });
  const { start } = AudioBufferSourceNode.prototype;
  AudioBufferSourceNode.prototype.start = function (...args) {
    // Phaser also schedules the next loop well in advance.
    if (this.buffer && (args[0] ?? 0) <= this.context.currentTime + 0.05) {
      const data = document.documentElement.dataset;
      const key = this.buffer.duration > 10 ? "music" : "effects";
      data[key] = String(Number(data[key] ?? 0) + 1);
    } else if (this.buffer && this.buffer.duration > 10) {
      document.documentElement.setAttribute(
        "data-loop",
        `${args[1]}+${args[2]}`
      );
    }
    start.apply(this, args);
  };
}

async function startGame(page: Page) {
  await page.addInitScript(listen);
  await enter(page);
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test("touch unlocks the soundtrack, independent volumes and mute survive a reload", async ({
  page,
}, info) => {
  await startGame(page);
  const root = page.locator("html");
  const menu = page.getByRole("button", { name: "Game menu" });
  const music = page.getByRole("slider", { name: "Music", exact: true });
  const effects = page.getByRole("slider", { name: "Sound effects" });
  const mute = page.getByRole("checkbox", { name: "Mute all" });
  await expect(root).toHaveAttribute("data-audible", "false");
  await expect(root).not.toHaveAttribute("data-music");
  await menu.tap();
  await expect(page.getByRole("heading", { name: "Audio" })).toBeVisible();
  await expect(music).toBeVisible();
  await expect(root).toHaveAttribute("data-music", "1");
  await expect(root).toHaveAttribute("data-audible", "true");
  await page.screenshot({ path: info.outputPath("audio-menu.png") });
  await music.press("Home");
  await expect(root).toHaveAttribute("data-audible", "false");
  await effects.press("End");
  await mute.check();
  await page.reload();
  await page.locator("#continue").tap();
  await expect(page.locator("#status")).toHaveText("1 online", {
    timeout: 20_000,
  });
  await menu.tap();
  await expect(mute).toBeChecked();
  await expect(music).toHaveValue("0");
  await expect(effects).toHaveValue("100");
  await expect(root).not.toHaveAttribute("data-effects");
  await expect(root).not.toHaveAttribute("data-heard");
  await mute.uncheck();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Jump" }).tap();
  await expect(root).toHaveAttribute("data-heard", "true");
  await expect(root).toHaveAttribute("data-effects", "2");
  await expect(root).not.toHaveAttribute("data-music");
});

test("keyboard play switches themes only on entering and leaving the Hollow", async ({
  page,
}) => {
  await startGame(page);
  const root = page.locator("html");
  await expect(page.locator("#travel")).toBeVisible();
  await page.keyboard.press("m");
  await expect(root).toHaveAttribute("data-music", "1");
  await expect(root).toHaveAttribute("data-loop", "0.125+72");
  await page
    .locator("#atlas .route")
    .filter({ hasText: "Crystal Hollow" })
    .tap();
  const gate = page.locator("#explore");
  await expect(gate).toHaveText("Crystal Hollow");
  await expect(root).toHaveAttribute("data-music", "1");
  await page.keyboard.press("r");
  await expect(gate).toHaveText("Return home");
  await expect(root).toHaveAttribute("data-music", "2");
  await expect(root).toHaveAttribute("data-loop", "0.125+64");
  await expect(gate).toBeEnabled();
  await page.keyboard.press("r");
  await expect(page.locator("#position")).toHaveText("X 4104");
  await expect(root).toHaveAttribute("data-audible", "true");
});

test("failed healing and another player's jumps stay quiet, reconnect restores one track", async ({
  page,
  browser,
}) => {
  test.setTimeout(45_000);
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
  await startGame(page);
  const root = page.locator("html");
  const status = page.locator("#status");
  await page.keyboard.press("h");
  await expect(root).toHaveAttribute("data-audible", "true");
  const other = await browser.newPage({ hasTouch: true });
  await other.addInitScript(listen);
  await enter(other);
  await expect(other.locator("#status")).toHaveText("2 online");
  await expect(status).toHaveText("2 online");
  await other.keyboard.press("h");
  await expect(other.locator("html")).toHaveAttribute("data-audible", "true");
  await other.keyboard.press("Space");
  await expect(other.locator("html")).toHaveAttribute("data-effects", "2");
  expect(await other.pageErrors()).toEqual([]);
  await expect(root).not.toHaveAttribute("data-effects");
  await other.close();
  await expect(status).toHaveText("1 online", { timeout: 20_000 });
  await page.evaluate(() => window.dispatchEvent(new Event("drop-room")));
  await expect(root).toHaveAttribute("data-music", "2", { timeout: 10_000 });
  await expect(status).toHaveText("1 online", { timeout: 20_000 });
  await expect(root).toHaveAttribute("data-audible", "true");
  await expect(root).not.toHaveAttribute("data-effects");
});

const roomSocket = /sessionId=/u;

test("the local jump sounds before the next room patch and lands only once", async ({
  page,
}) => {
  const stream: { paused: boolean } = { paused: false };
  const backlog: (string | Buffer)[] = [];
  await page.routeWebSocket(roomSocket, (socket) => {
    const server = socket.connectToServer();
    server.onMessage((packet) => {
      if (stream.paused) {
        backlog.push(packet);
        return;
      }
      for (const queued of backlog) {
        socket.send(queued);
      }
      backlog.length = 0;
      socket.send(packet);
    });
  });
  await startGame(page);
  const root = page.locator("html");
  await page.keyboard.press("h");
  await expect(root).toHaveAttribute("data-audible", "true");
  await expect(root).not.toHaveAttribute("data-effects");
  stream.paused = true;
  await page.getByRole("button", { name: "Jump" }).tap();
  await expect(root).toHaveAttribute("data-effects", "1");
  await expect.poll(() => backlog.length).toBeGreaterThan(0);
  await expect(page.locator("#position")).toHaveAttribute(
    "data-grounded",
    "true"
  );
  stream.paused = false;
  await expect(root).toHaveAttribute("data-effects", "2");
  await expect(page.locator("#position")).toHaveAttribute(
    "data-grounded",
    "true"
  );
});
