import type { Client } from "@colyseus/core";
import { CHAT, chatIntent } from "@rpg/protocol";
import type { Housing } from "./housing.ts";
import type { Moderation } from "./moderation.ts";

export class Chat {
  private readonly housing: Housing;
  private readonly desk: Moderation;
  private readonly limits = new Map<string, number[]>();
  constructor(housing: Housing, desk: Moderation) {
    this.housing = housing;
    this.desk = desk;
  }
  enable(client: Client) {
    if (this.housing.identity(client.sessionId)) {
      client.send(CHAT, { kind: "enabled" });
    }
  }
  // Keep the five most recent attempts across transfers and reconnects.
  private accept(id: string) {
    const cutoff = performance.now() - 4000;
    for (const [key, times] of this.limits) {
      if ((times.at(-1) ?? 0) > cutoff) {
        break;
      }
      this.limits.delete(key);
    }
    const recent = this.limits.get(id)?.filter((at) => at > cutoff) ?? [];
    if (recent.length >= 5) {
      return false;
    }
    this.limits.delete(id);
    this.limits.set(id, [...recent, performance.now()]);
    return true;
  }
  receive(client: Client, raw: unknown) {
    const id = this.housing.identity(client.sessionId);
    if (!id) {
      return;
    }
    const error = (message: string) =>
      client.send(CHAT, { kind: "error", message });
    if (!this.accept(id)) {
      return error("Slow down. Try again shortly.");
    }
    if (this.desk.restricted(id)) {
      return error("Chat restricted.");
    }
    const result = chatIntent.safeParse(raw);
    if (!result.success) {
      return error("Use 1–160 characters on one line.");
    }
    const { channel, text } = result.data;
    const audience = this.housing.parties.audience(client, channel);
    if (!audience) {
      return error("Join a party first.");
    }
    const { name, recipients } = audience;
    const line = { kind: "line", name, channel, text };
    for (const target of recipients) {
      if (target.id === id || this.housing.store.blocks.denied(id, target.id)) {
        continue;
      }
      // observe also checks the recipient's personal mute and the sender's restriction.
      const ref = this.desk.observe(id, target.id, name, channel, text);
      if (ref) {
        target.client.send(CHAT, { ...line, ref });
      }
    }
    client.send(CHAT, line);
  }
}
