import { TILE } from "@rpg/protocol";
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

  sample(time: number) {
    while (this.count > 1 && this.at(1).time <= time) {
      this.drop();
    }
    const a = this.at(0);
    if (this.count < 2 || time <= a.time) {
      this.x = a.x;
      this.y = a.y;
    } else {
      const b = this.at(1);
      const fraction = (time - a.time) / (b.time - a.time);
      this.x = a.x + (b.x - a.x) * fraction;
      this.y = a.y + (b.y - a.y) * fraction;
    }
    return this;
  }
}
