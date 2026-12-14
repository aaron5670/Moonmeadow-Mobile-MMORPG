import type { Direction, Player, Terrain } from "@rpg/protocol";
import {
  advance,
  animateMovement,
  followFox,
  INPUT_TIMEOUT_MS,
  jump,
  STEP_MS,
  TILE,
  WALK_SPEED,
} from "@rpg/protocol";

type State = Pick<
  InstanceType<typeof Player>,
  | "x"
  | "y"
  | "grounded"
  | "vy"
  | "moveId"
  | "left"
  | "foxX"
  | "foxY"
  | "foxRest"
>;
interface Command {
  axis: Direction;
  jump: boolean;
  seq: number;
  time: number;
}

// Allow two ticks for the last patch before a gap and the first one after it.
// The server still expires movement at INPUT_TIMEOUT_MS.
const horizon = INPUT_TIMEOUT_MS + 2 * STEP_MS;
const resumeAfter = 200;

// A private visual body. Neither the replicated schema nor the coordinates
// used for interactions are ever written by prediction.
export class Prediction {
  private readonly body = {
    player: {
      x: 0,
      y: 0,
      grounded: false,
      left: false,
      frame: 0,
      foxX: 0,
      foxY: 0,
      foxRest: false,
    },
    vy: 0,
    stride: 0,
  };
  private readonly pending: Command[] = [];
  private axis: Direction = 0;
  private sequence = 0;
  private offset: number | undefined;
  private jumpOffset: number | undefined;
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
    // Apply changes to the running body immediately. Replay only when a new
    // snapshot arrives, even if a jump and a reversal happen during silence.
    if (leap) {
      jump(this.body);
    }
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
    if (state.grounded) {
      this.jumpOffset = undefined;
    }
    if (index >= 0) {
      // One patch may acknowledge multiple commands. A delayed jump while
      // running must not add its entire network delay to horizontal travel.
      for (const command of this.pending.splice(0, index + 1)) {
        const offset =
          Math.min(command.time + STEP_MS, time - STEP_MS / 2) - stamp;
        if (this.axis !== command.axis || this.offset === undefined) {
          this.offset = offset;
          this.axis = command.axis;
        }
        if (command.jump && !state.grounded && state.vy < 0) {
          this.jumpOffset ??= offset;
        }
      }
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
    this.offset = undefined;
    this.jumpOffset = undefined;
    this.body.stride = 0;
    this.renderedStamp = -1;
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
    const confirmed =
      this.offset === undefined ? this.received : this.stamp + this.offset;
    // The server was still processing the old direction at the time of this
    // snapshot. Keep the local simulation until the overlapping input settles.
    const [first] = this.pending;
    if (first && confirmed > first.time) {
      return;
    }
    const { player } = this.body;
    player.x = state.x;
    player.y = state.y;
    player.grounded = state.grounded;
    this.body.vy = state.vy;
    let { axis } = this;
    let cursor = Math.max(time - horizon, Math.min(time, confirmed));
    if (this.jumpOffset !== undefined) {
      const start = Math.max(time - horizon, this.stamp + this.jumpOffset);
      this.simulate(0, cursor - start, terrain, width);
    }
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
    width: number,
    bond = 0
  ) {
    const dt = time - this.previous;
    const { player } = this.body;
    if (dt > resumeAfter) {
      this.reset();
      view.x = state.x;
      view.y = state.y;
      player.x = state.x;
      player.y = state.y;
      player.foxX = state.foxX;
      player.foxY = state.foxY;
      player.foxRest = state.foxRest;
      player.left = state.left;
      player.grounded = state.grounded;
      this.body.vy = state.vy;
      animateMovement(this.body, state.x, time);
      this.previous = time;
      return player;
    }
    // A rendering pause and a missing network update have different clocks.
    // Hold on a sustained outage. If the stream is live but the command never
    // settled, discard it so a held direction can be reissued without a jump.
    const waitingSince = this.pending[0]?.time ?? time;
    if (time - this.received > horizon) {
      this.previous = time;
      return player;
    }
    if (time - waitingSince > horizon) {
      this.pending.length = 0;
      this.axis = 0;
      this.offset = undefined;
      this.jumpOffset = undefined;
      this.renderedStamp = -1;
    }
    if (this.renderedStamp !== this.stamp) {
      this.replay(state, this.previous, terrain, width);
      this.errorX = view.x - player.x;
      this.errorY = view.y - player.y;
      this.renderedStamp = this.stamp;
    }
    const previousX = player.x;
    this.simulate(this.direction, dt, terrain, width);
    animateMovement(this.body, previousX, time);
    followFox(player, terrain, dt, previousX, width, bond);
    this.previous = time;
    const decay = Math.exp(-dt / 65);
    // A few missed heartbeats can put the server behind a moving client.
    // Spread that correction over several steps instead of cancelling a frame.
    const distance = Math.abs(player.x - previousX);
    this.errorX = correction(
      this.errorX,
      decay,
      distance ? distance * 0.18 : (dt * WALK_SPEED) / 1000
    );
    this.errorY = correction(this.errorY, decay);
    view.x = player.x + this.errorX;
    view.y = player.y + this.errorY;
    return player;
  }
}
function correction(
  error: number,
  decay: number,
  limit = Number.POSITIVE_INFINITY
) {
  const distance = Math.abs(error);
  if (distance > 2 * TILE || distance < 0.01) {
    return 0;
  }
  return Math.sign(error) * Math.max(distance * decay, distance - limit);
}
