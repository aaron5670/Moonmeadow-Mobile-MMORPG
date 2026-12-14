import type { Direction, Player, Terrain } from "@rpg/protocol";
import { advance, jump, STEP_MS, TILE } from "@rpg/protocol";

type State = Pick<
  InstanceType<typeof Player>,
  "x" | "y" | "grounded" | "vy" | "moveId"
>;
interface Command {
  axis: Direction;
  jump: boolean;
  seq: number;
  time: number;
}

const horizon = 200;

// A private visual body. Neither the replicated schema nor the coordinates
// used for interactions are ever written by prediction.
export class Prediction {
  private readonly body = { player: { x: 0, y: 0, grounded: false }, vy: 0 };
  private readonly pending: Command[] = [];
  private axis: Direction = 0;
  private sequence = 0;
  private offset = 0;
  private stamp = -1;
  private confirmedX = Number.NaN;
  private confirmedY = Number.NaN;
  private previous = Number.NEGATIVE_INFINITY;
  private errorX = 0;
  private errorY = 0;
  private received = Number.NEGATIVE_INFINITY;
  private renderedStamp = -1;

  input(axis: Direction, leap: boolean, time: number) {
    this.sequence = (this.sequence % 65_535) + 1;
    const command = { axis, jump: leap, seq: this.sequence };
    if (this.pending.length === 16) {
      this.pending.shift();
    }
    this.pending.push({
      ...command,
      time: Math.max(this.previous, time - STEP_MS),
    });
    this.renderedStamp = -1;
    return command;
  }

  confirm(state: State, stamp: number, time: number) {
    if (
      Math.abs(this.confirmedX - state.x) > TILE ||
      Math.abs(this.confirmedY - state.y) > TILE
    ) {
      this.reset();
    }
    this.confirmedX = state.x;
    this.confirmedY = state.y;
    const index = this.pending.findIndex((input) => input.seq === state.moveId);
    const command = this.pending[index];
    if (command) {
      this.axis = command.axis;
      // The first acknowledged step already includes one interval of travel.
      // Anchor to the input time so packet arrival jitter cannot change speed.
      this.offset =
        Math.min(command.time + STEP_MS, time - STEP_MS / 2) - stamp;
      this.pending.splice(0, index + 1);
    }
    this.stamp = stamp;
    this.received = time;
  }

  get direction() {
    return this.pending.at(-1)?.axis ?? this.axis;
  }

  reset() {
    this.confirmedX = Number.NaN;
    this.confirmedY = Number.NaN;
    this.axis = 0;
    this.pending.length = 0;
    this.offset = 0;
    this.previous = Number.NEGATIVE_INFINITY;
    this.errorX = 0;
    this.errorY = 0;
  }

  private simulate(
    axis: Direction,
    ms: number,
    terrain: Terrain,
    width: number
  ) {
    if (axis === 0 && this.body.player.grounded) {
      return;
    }
    for (let left = ms; left > 0; left -= 100) {
      advance(this.body, axis, left, terrain, width);
    }
  }

  private replay(state: State, time: number, terrain: Terrain, width: number) {
    const { player } = this.body;
    player.x = state.x;
    player.y = state.y;
    player.grounded = state.grounded;
    this.body.vy = state.vy;
    let { axis } = this;
    const first = this.pending[0]?.time ?? time;
    let cursor = Math.max(
      time - horizon,
      Math.min(first, this.stamp + this.offset)
    );
    for (const input of this.pending) {
      const end = Math.min(time, Math.max(cursor, input.time));
      this.simulate(axis, end - cursor, terrain, width);
      if (input.jump) {
        jump(this.body);
      }
      ({ axis } = input);
      cursor = end;
    }
    this.simulate(axis, time - cursor, terrain, width);
  }

  draw(
    view: { x: number; y: number },
    state: State,
    time: number,
    terrain: Terrain,
    width: number
  ) {
    const dt = time - this.previous;
    if (dt > horizon) {
      this.reset();
      view.x = state.x;
      view.y = state.y;
      this.renderedStamp = -1;
      this.previous = time;
      return;
    }
    // A stalled connection should hold the last visual pose, not keep walking
    // or abruptly rewind to a stale packet. A resumed tab snaps above.
    const waitingSince = this.pending[0]?.time ?? time;
    if (time - Math.min(this.received, waitingSince) > horizon) {
      this.previous = time;
      return;
    }
    const { player } = this.body;
    if (this.renderedStamp !== this.stamp) {
      this.replay(state, this.previous, terrain, width);
      this.errorX = view.x - player.x;
      this.errorY = view.y - player.y;
      this.renderedStamp = this.stamp;
    }
    this.simulate(this.direction, dt, terrain, width);
    this.previous = time;
    const decay = Math.exp(-dt / 65);
    this.errorX = correction(this.errorX, decay);
    this.errorY = correction(this.errorY, decay);
    view.x = player.x + this.errorX;
    view.y = player.y + this.errorY;
  }
}
function correction(error: number, decay: number) {
  const distance = Math.abs(error);
  return distance > TILE || distance < 0.01 ? 0 : error * decay;
}
