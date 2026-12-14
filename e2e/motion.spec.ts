import { expect, test } from "@playwright/test";
import { DayClock } from "../apps/client/src/day-clock.js";
import { Motion } from "../apps/client/src/motion.js";
import { Playback } from "../apps/client/src/playback.js";
import { Prediction } from "../apps/client/src/prediction.js";

const ground = (_col: number, row: number) => (row >= 5 ? "1" : "0");
const spawn = {
  foxX: 78,
  foxY: 80,
  foxRest: true,
  left: false,
  x: 100,
  y: 80,
  vy: 0,
  grounded: true,
  moveId: 0,
};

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
  for (const now of [250, 400, 460]) {
    prediction.draw(view, server, now, wall, 1024);
  }
  const pose = { ...view };
  prediction.draw(view, server, 580, wall, 1024);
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
  for (let now = 16; now <= 464; now += 16) {
    prediction.confirm(spawn, now, now);
    prediction.draw(view, spawn, now, ground, 1024);
  }
  expect(view.x).toBeGreaterThan(spawn.x);
  expect(view.x).toBeLessThanOrEqual(spawn.x + 33.6);
  // A stuck acknowledgement must not permanently suppress future commands.
  prediction.confirm(spawn, 480, 480);
  prediction.draw(view, spawn, 480, ground, 1024);
  expect(prediction.direction).toBe(0);
  expect(view.x).toBe(spawn.x);
  const arrival = { ...spawn, x: 600 };
  prediction.confirm(arrival, 500, 500);
  prediction.draw(view, arrival, 500, ground, 1024);
  expect(view.x).toBe(600);
  expect(prediction.direction).toBe(0);
});

test("a short downlink stall does not pause walking, jumping, turning or releasing", () => {
  for (const fps of [30, 60, 120]) {
    const prediction = new Prediction();
    const view = { x: 0, y: 0 };
    const step = 1000 / fps;
    const server = Object.freeze({ ...spawn });
    prediction.confirm(server, 9000, 0);
    prediction.draw(view, server, 0, ground, 1024);
    prediction.input(1, false, step);
    for (let frame = 1; frame <= fps * 0.4; frame += 1) {
      const now = frame * step;
      if (frame === fps * 0.3) {
        prediction.input(-1, true, now);
      }
      const previous = view.x;
      const pose = prediction.draw(view, server, now, ground, 1024);
      if (frame < fps * 0.3) {
        expect(pose.left).toBe(false);
        expect(pose.frame).toBeGreaterThanOrEqual(2);
        expect(pose.foxX).toBeGreaterThan(server.foxX);
      } else {
        expect(pose.left).toBe(true);
        expect(pose.frame).toBe(10);
      }
      expect(view.x - previous).toBeCloseTo(
        (frame < fps * 0.3 ? 72 : -72) / fps
      );
    }
    expect(view.y).toBeLessThan(65);
    const stop = prediction.input(0, false, 400 + step);
    const { x } = view;
    prediction.draw(view, server, 400 + step, ground, 1024);
    expect(view.x).toBeCloseTo(x);
    const accepted = {
      ...server,
      x,
      y: view.y,
      grounded: false,
      vy: -120,
      moveId: stop.seq,
    };
    prediction.confirm(accepted, 9433, 440);
    prediction.draw(view, accepted, 450, ground, 1024);
    expect(view.x).toBeCloseTo(x);
    expect(prediction.direction).toBe(0);
  }
});

test("in-order catch-up after a 380 ms pause does not shove the camera forward", () => {
  const view = { x: 0, y: 0 };
  const prediction = new Prediction();
  prediction.confirm(spawn, 0, 0);
  prediction.draw(view, spawn, 0, ground, 1024);
  const move = prediction.input(1, false, 16);
  const server = { ...spawn, moveId: move.seq };
  for (let frame = 1; frame <= 45; frame += 1) {
    const now = (frame * 1000) / 60;
    if (frame === 4 || (frame >= 28 && frame % 2 === 0)) {
      const first = frame === 28 ? 6 : frame;
      for (let f = first; f <= frame; f += 2) {
        server.x = spawn.x + (f - 2) * 1.2;
        prediction.confirm(server, ((f - 2) * 1000) / 60, now);
      }
    }
    prediction.draw(view, server, now, ground, 1024);
    expect(view.x).toBeCloseTo(spawn.x + frame * 1.2);
  }
});

test("remote walkers coast briefly and correct a reversal without jumping or rewinding time", () => {
  const view = new Motion();
  const clock = new Playback();
  clock.receive(0, 0);
  clock.at(0);
  view.push(100, 80, 0);
  view.push(102.4, 80, 1000 / 30);
  expect(view.sample(clock.at(100), true).x).toBeCloseTo(102.4);
  expect(view.sample(clock.at(200), true).x).toBeCloseTo(109.6);
  const last = clock.at(380);
  expect(view.sample(last, true).x).toBeCloseTo(114.4);
  // A backlog can arrive over multiple frames after the interpolation buffer ran dry.
  clock.receive(200, 400);
  const current = clock.at(400);
  expect(current - last).toBeGreaterThan(18);
  for (let i = 2; i <= 12; i += 1) {
    view.push(102.4 - (i - 1) * 2.4, 80, (i * 1000) / 30);
    clock.receive((i * 1000) / 30, 400);
  }
  expect(view.sample(current, true).x).toBeGreaterThan(110);
  for (let time = 420; time <= 800; time += 20) {
    view.sample(clock.at(time), false);
  }
  expect(view.x).toBeCloseTo(76);
  view.push(500, 1400, 820);
  expect(view.sample(810, true)).toMatchObject({ x: 500, y: 1400 });
});

test("scenery keeps time without packets, including across day rollover", () => {
  const day = new DayClock();
  expect(day.seconds(23_999, 0)).toBeCloseTo(2399.9);
  expect(day.seconds(23_999, 380)).toBeCloseTo(0.28);
  expect(day.seconds(3, 420)).toBeCloseTo(0.32);
});

test("a late jump acknowledgement never adds extra running distance", () => {
  const view = { x: 0, y: 0 };
  const prediction = new Prediction();
  prediction.confirm(spawn, 0, 0);
  prediction.draw(view, spawn, 0, ground, 1024);
  const walk = prediction.input(1, false, 16);
  const runner = { ...spawn, moveId: walk.seq };
  let leap = 0;
  let previousY = spawn.y;
  for (let frame = 1; frame <= 48; frame += 1) {
    const now = (frame * 1000) / 60;
    if (frame === 19) {
      leap = prediction.input(1, true, now).seq;
    }
    // The server continues the held direction but gets the jump 200 ms late.
    if (frame >= 4 && frame % 2 === 0) {
      const stamp = ((frame - 2) * 1000) / 60;
      runner.x = spawn.x + stamp * 0.072;
      if (frame >= 34) {
        const air = (stamp - 500) / 1000;
        runner.moveId = leap;
        runner.vy = -212 + 600 * air;
        runner.y = spawn.y - 212 * air + 300 * air ** 2;
        runner.grounded = false;
      }
      prediction.confirm(runner, stamp, now);
    }
    prediction.draw(view, runner, now, ground, 1024);
    expect(view.x).toBeCloseTo(spawn.x + frame * 1.2);
    expect(Math.abs(view.y - previousY)).toBeLessThan(4);
    previousY = view.y;
  }
});

test("a missed heartbeat corrects gradually without cancelling forward progress", () => {
  const prediction = new Prediction();
  const view = { x: 0, y: 0 };
  prediction.confirm(spawn, 0, 0);
  prediction.draw(view, spawn, 0, ground, 1024);
  const walk = prediction.input(1, false, 16);
  const server = { ...spawn, moveId: walk.seq };
  for (let frame = 1; frame <= 90; frame += 1) {
    const now = (frame * 1000) / 60;
    if (frame === 4 || (frame >= 28 && frame % 2 === 0)) {
      const stamp = ((frame - 2) * 1000) / 60;
      const lost = frame === 4 ? 0 : 7.2;
      if (frame === 28) {
        prediction.confirm({ ...server, x: 113 }, 220, now);
      }
      server.x = spawn.x + stamp * 0.072 - lost;
      prediction.confirm(server, stamp, now);
    }
    const before = view.x;
    prediction.draw(view, server, now, ground, 1024);
    expect(view.x - before).toBeGreaterThan(0.96);
  }
  expect(view.x).toBeCloseTo(spawn.x + 108 - 7.2);
});
