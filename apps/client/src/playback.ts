import { STEP_MS } from "@rpg/protocol";

// Play the whole room on one clock, two ticks behind the latest simulation.
// Smooth the clock offset, not the distance travelled by each character.
export class Playback {
  private offset = Number.NaN;
  private last = Number.NEGATIVE_INFINITY;
  receive(stamp: number, now: number) {
    const offset = now - stamp;
    this.offset =
      now - this.last > 250
        ? offset
        : this.offset + (offset - this.offset) * 0.05;
    this.last = now;
  }
  at(now: number) {
    return now - this.offset - 2 * STEP_MS;
  }
}
