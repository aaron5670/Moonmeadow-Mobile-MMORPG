import { STEP_MS, TILE } from "@rpg/protocol";

// Keep a short horizontal coast below one tile. Never project a jump or dash.
function coastDistance(dx: number, duration: number, late: number) {
  const speed = dx / duration;
  if (Math.abs(speed) > 0.106) {
    return 0;
  }
  const distance = speed * Math.min(late, 5 * STEP_MS);
  return Math.max(-12, Math.min(12, distance));
}

export class Motion {
  x = 0;
  y = 0;
  private readonly samples = Array.from({ length: 6 }, () => ({
    x: 0,
    y: 0,
    time: Number.NEGATIVE_INFINITY,
  }));
  private first = 0;
  private count = 0;
  private previous = Number.NEGATIVE_INFINITY;
  private recovering = false;

  private at(index: number) {
    const point = this.samples[(this.first + index) % this.samples.length];
    if (!point) {
      throw new Error("Missing movement sample");
    }
    return point;
  }

  push(x: number, y: number, time: number) {
    if (this.count > 0) {
      const last = this.at(this.count - 1);
      if (
        time - last.time > 200 ||
        Math.abs(last.x - x) > TILE ||
        Math.abs(last.y - y) > TILE
      ) {
        this.count = 0;
      } else if (time <= last.time) {
        return;
      }
    }
    if (this.count === 0) {
      this.recovering = false;
      this.previous = Number.NEGATIVE_INFINITY;
      this.x = x;
      this.y = y;
    }
    if (this.count === this.samples.length) {
      this.drop();
    }
    const point = this.at(this.count);
    point.x = x;
    point.y = y;
    point.time = time;
    this.count += 1;
  }

  private drop() {
    this.first = (this.first + 1) % this.samples.length;
    this.count -= 1;
  }

  sample(time: number, coast = false) {
    const elapsed = time - this.previous;
    this.previous = time;
    while (this.count > 2 && this.at(1).time <= time) {
      this.drop();
    }
    const a = this.at(0);
    if (this.count < 2 || time <= a.time) {
      this.x = a.x;
      this.y = a.y;
    } else {
      const b = this.at(1);
      const duration = b.time - a.time;
      const fraction = Math.min(1, (time - a.time) / duration);
      let target = a.x + (b.x - a.x) * fraction;
      this.y = a.y + (b.y - a.y) * fraction;
      const projecting = coast && time > b.time && b.y === a.y;
      if (projecting) {
        target += coastDistance(b.x - a.x, duration, time - b.time);
      }
      // If the actor stopped or reversed during the gap, catch up over
      // several frames instead of popping back on the first new packet.
      const step = Math.max(0, elapsed) * 0.15;
      if ((projecting || this.recovering) && Math.abs(target - this.x) > step) {
        this.recovering = true;
        this.x += Math.sign(target - this.x) * step;
      } else {
        this.x = target;
        this.recovering = projecting;
      }
    }
    return this;
  }
}
