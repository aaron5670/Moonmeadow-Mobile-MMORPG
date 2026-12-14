import { expect, test } from "@playwright/test";
import { Motion } from "../apps/client/src/motion.js";
import { Playback } from "../apps/client/src/playback.js";
import { Prediction } from "../apps/client/src/prediction.js";

const ground = (_col: number, row: number) => (row >= 5 ? "1" : "0");
const spawn = { x: 100, y: 80, vy: 0, grounded: true, moveId: 0 };

test("remote players play timestamped poses evenly despite batched arrivals", () => {
  for (const fps of [30, 60, 120]) {
    const view = new Motion();
    const clock = new Playback();
    let tick = 0;
    let previous = 100;
    for (let frame = 0; frame <= fps; frame += 1) {
      const now = (frame * 1000) / fps;
      while ((tick * 1000) / 30 + (tick % 3 === 1 ? 32 : 0) <= now) {
        const stamp = (tick * 1000) / 30;
        clock.receive(stamp, now);
        view.push(100 + tick * 2.4, 80, stamp);
        tick += 1;
      }
      view.sample(clock.at(now));
      if (now > 160) {
        expect(Math.abs(view.x - previous - 72 / fps)).toBeLessThan(0.26);
      }
      previous = view.x;
    }
    expect(view.sample(1400).x).toBeCloseTo(172);
  }
});

test("remote reversals stay bounded and travel or resume skips stale frames", () => {
  const view = new Motion();
  view.push(50, 80, 0);
  view.push(54, 74, 32);
  view.push(50, 80, 64);
  expect(view.sample(16)).toMatchObject({ x: 52, y: 77 });
  expect(view.sample(32).x).toBe(54);
  expect(view.sample(56).x).toBe(51);
  view.push(800, 1400, 96);
  expect(view.sample(70)).toMatchObject({ x: 800, y: 1400 });
  view.push(803, 1395, 4000);
  expect(view.sample(3990)).toMatchObject({ x: 803, y: 1395 });
});

test("walk immediately, replay changes over delayed acknowledgements and reconcile release", () => {
  for (const fps of [30, 60, 120]) {
    const prediction = new Prediction();
    const view = { x: 0, y: 0 };
    const server = { ...spawn };
    const step = 1000 / fps;
    prediction.confirm(server, 0, 0);
    prediction.draw(view, server, 0, ground, 1024);
    const walk = prediction.input(1, false, step);
    let tick = 1;
    for (let frame = 1; frame <= fps; frame += 1) {
      const now = frame * step;
      while ((tick * 1000) / 30 + 90 + (tick % 2 ? 25 : 0) <= now) {
        server.moveId = walk.seq;
        server.x = 100 + tick * 2.4;
        prediction.confirm(server, (tick * 1000) / 30, now);
        tick += 1;
      }
      prediction.draw(view, server, now, ground, 1024);
      expect(view.x).toBeCloseTo(100 + now * 0.072);
    }
    const reverse = prediction.input(-1, false, 1000 + step);
    prediction.draw(view, server, 1000 + step, ground, 1024);
    expect(view.x).toBeCloseTo(172 - step * 0.072);
    const stop = prediction.input(0, false, 1000 + step * 2);
    server.moveId = reverse.seq;
    server.x = 169.6;
    prediction.confirm(server, 1033, 1000 + step * 2);
    prediction.draw(view, server, 1000 + step * 2, ground, 1024);
    server.moveId = stop.seq;
    for (let frame = 3; frame < fps; frame += 1) {
      const now = 1000 + step * frame;
      prediction.confirm(server, now - 90, now);
      prediction.draw(view, server, now, ground, 1024);
    }
    expect(view.x).toBe(server.x);
  }
});

test("prediction respects walls, jumps without editing state, freezes on stalls and resets on travel", () => {
  const wall = (col: number, row: number) =>
    col === 7 ? "1" : ground(col, row);
  const view = { x: 0, y: 0 };
  const prediction = new Prediction();
  const server = Object.freeze({ ...spawn });
  prediction.confirm(server, 0, 0);
  prediction.draw(view, server, 0, wall, 1024);
  prediction.input(1, false, 16);
  prediction.draw(view, server, 100, wall, 1024);
  expect(view.x).toBe(106);
  prediction.input(0, true, 116);
  prediction.draw(view, server, 116, wall, 1024);
  expect(view.y).toBeLessThan(80);
  const pose = { ...view };
  prediction.draw(view, server, 250, wall, 1024);
  expect(view).toEqual(pose);
  const destination = { ...spawn, x: 740 };
  prediction.confirm(destination, 3000, 3000);
  prediction.draw(view, destination, 3000, ground, 1024);
  expect(view).toEqual({ x: 740, y: 80 });
});

test("unacknowledged walking is bounded even when other updates keep arriving", () => {
  const prediction = new Prediction();
  const view = { x: 0, y: 0 };
  prediction.confirm(spawn, 0, 0);
  prediction.draw(view, spawn, 0, ground, 1024);
  prediction.input(1, false, 16);
  for (let now = 16; now <= 400; now += 16) {
    prediction.confirm(spawn, now, now);
    prediction.draw(view, spawn, now, ground, 1024);
  }
  expect(view.x).toBeGreaterThan(spawn.x);
  expect(view.x).toBeLessThanOrEqual(spawn.x + 14.4);
  const arrival = { ...spawn, x: 600 };
  prediction.confirm(arrival, 416, 416);
  prediction.draw(view, arrival, 416, ground, 1024);
  expect(view.x).toBe(600);
  expect(prediction.direction).toBe(0);
});
