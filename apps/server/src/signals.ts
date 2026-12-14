import type { Client } from "@colyseus/core";
import type { Player, WorldState } from "@rpg/protocol";
import { SIGNAL, SIGNAL_MS, signalIntent, signalNearby } from "@rpg/protocol";

interface Actor {
  client: Client;
  connected: boolean;
  player: InstanceType<typeof Player>;
}
export class SignalRate {
  private readonly denied: (a: string, b: string) => boolean;
  private readonly observe: (
    from: string,
    to: string,
    name: string,
    kind: string
  ) => void;
  constructor(
    denied: (a: string, b: string) => boolean = () => false,
    observe: (
      from: string,
      to: string,
      name: string,
      kind: string
    ) => void = () => undefined
  ) {
    this.observe = observe;
    this.denied = denied;
  }
  private readonly deadlines = new Map<string, number>();
  private readonly muted = new WeakSet<Actor>();
  // Monotonic insertion order keeps only the last three seconds across rooms.
  accept(id: string, now: number) {
    for (const [key, until] of this.deadlines) {
      if (until > now) {
        break;
      }
      this.deadlines.delete(key);
    }
    if (this.deadlines.has(id)) {
      return false;
    }
    this.deadlines.set(id, now + SIGNAL_MS);
    return true;
  }
  relay(
    world: WorldState,
    occupants: ReadonlyMap<string, Actor>,
    client: Client,
    accountId: string | undefined,
    raw: unknown
  ) {
    const actor = occupants.get(client.sessionId);
    const intent = signalIntent.safeParse(raw);
    if (!actor?.connected || actor.client !== client || !intent.success) {
      return;
    }
    const kind = intent.data;
    if (kind === "mute" || kind === "unmute") {
      if (kind === "mute") {
        this.muted.add(actor);
      } else {
        this.muted.delete(actor);
      }
      return;
    }
    if (!this.accept(accountId ?? client.sessionId, performance.now())) {
      return;
    }
    const cue = {
      kind,
      from: client.sessionId,
      until: world.simulationMs + SIGNAL_MS,
    };
    for (const other of occupants.values()) {
      if (
        other.connected &&
        !this.denied(client.sessionId, other.client.sessionId) &&
        (actor === other || !this.muted.has(other)) &&
        signalNearby(world.area, actor.player, other.player)
      ) {
        other.client.send(SIGNAL, cue);
        if (actor !== other) {
          this.observe(
            client.sessionId,
            other.client.sessionId,
            actor.player.name,
            kind
          );
        }
      }
    }
  }
}
