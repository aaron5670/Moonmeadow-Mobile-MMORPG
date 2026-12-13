import { expect, test } from "@playwright/test";
import { Motion } from "../apps/client/src/motion.js";

test("30 Hz movement advances on every rendered frame and stops at the last confirmed position", () => {
  for (const fps of [30, 60, 120]) {
    const view = new Motion();
    view.sample(100, 40, 0);
    for (let frame = 1; frame <= fps; frame += 1) {
      const tick = Math.ceil((frame * 30) / fps);
      view.sample(100 + tick * 2.4, 40, (frame * 1000) / fps);
      expect(view.x).toBeCloseTo(100 + (frame * 72) / fps);
    }
    expect(view.sample(172, 40, 1050).x).toBe(172);
  }
});

test("reversals stay bounded and travel or resume skips stale frames", () => {
  const view = new Motion();
  view.sample(50, 80, 0);
  view.sample(54, 74, 16);
  expect(view.y).toBeGreaterThan(74);
  expect(view.y).toBeLessThan(80);
  const { x } = view;
  view.sample(50, 80, 26);
  expect(view.x).toBeLessThan(x);
  expect(view.x).toBeGreaterThan(50);
  expect(view.sample(50, 80, 54)).toMatchObject({ x: 50, y: 80 });
  expect(view.sample(800, 1400, 68)).toMatchObject({ x: 800, y: 1400 });
  expect(view.sample(803, 1395, 4000)).toMatchObject({ x: 803, y: 1395 });
});
