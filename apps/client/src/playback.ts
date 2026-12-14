import { STEP_MS } from "@rpg/protocol";

// Play the whole room on one clock, two ticks behind the latest simulation.
// Smooth the clock offset, not the distance travelled by each character.
export class Playback {
  private offset = Number.NaN;
  private latest = Number.NaN;
  private lastFrame = Number.NEGATIVE_INFINITY;
  receive(stamp: number, now: number) {
    this.latest = now - stamp;
  }
  at(now: number) {
    // Only the newest packet in a burst can tell us the clock offset.
    // Limit changes while rendering so stale packets cannot rewind playback.
    if (!Number.isFinite(this.offset) || now - this.lastFrame > 1000) {
      this.offset = this.latest;
    } else {
      const drift = (this.latest - this.offset) * 0.05;
      this.offset += Math.max(-1, Math.min(1, drift));
    }
    this.lastFrame = now;
    return now - this.offset - 2 * STEP_MS;
  }
}
