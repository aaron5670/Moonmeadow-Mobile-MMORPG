import { DAY_MS } from "@rpg/protocol";

// Scenery has no gameplay authority. Let it run between the 100 ms day
// samples and gently correct drift, including across midnight.
export class DayClock {
  private tick = -1;
  private origin = 0;
  seconds(tick: number, now: number) {
    if (tick !== this.tick) {
      const phase = (now - this.origin) % DAY_MS;
      const error = tick * 100 - phase;
      const drift = ((error + 1.5 * DAY_MS) % DAY_MS) - DAY_MS / 2;
      if (this.tick < 0 || Math.abs(drift) > 1000) {
        this.origin = now - tick * 100;
      } else {
        this.origin -= Math.max(-1, Math.min(1, drift));
      }
      this.tick = tick;
    }
    return ((now - this.origin) % DAY_MS) / 1000;
  }
}
