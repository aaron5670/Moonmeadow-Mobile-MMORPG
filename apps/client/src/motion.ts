// Both rooms publish at 30 Hz. Only interpolate confirmed positions.
const interval = 1000 / 30;

export class Motion {
  x = 0;
  y = 0;
  private targetX = 0;
  private targetY = 0;
  private remaining = 0;
  private previous = Number.NEGATIVE_INFINITY;

  sample(x: number, y: number, time: number) {
    const elapsed = time - this.previous;
    this.previous = time;
    if (x !== this.targetX || y !== this.targetY) {
      this.targetX = x;
      this.targetY = y;
      this.remaining = interval;
    }
    // Spawn, resume and fast travel must never pan through intervening terrain.
    if (
      elapsed >= this.remaining ||
      Math.abs(x - this.x) > 16 ||
      Math.abs(y - this.y) > 16
    ) {
      this.x = x;
      this.y = y;
      this.remaining = 0;
    } else if (elapsed > 0) {
      this.x += ((x - this.x) * elapsed) / this.remaining;
      this.y += ((y - this.y) * elapsed) / this.remaining;
      this.remaining -= elapsed;
    }
    return this;
  }
}
