import { randomUUID } from "node:crypto";
import type { Client } from "@colyseus/core";
import type { SafetyIntent, SafetyReply } from "@rpg/protocol";
import { SAFETY, safetyIntent } from "@rpg/protocol";
import { z } from "zod";

interface Interaction {
  at: number;
  channel: "signal" | "local" | "party";
  from: string;
  name: string;
  ref: string;
  reported: boolean;
  text: string;
}
type Action = Extract<SafetyIntent, { action: "report" }>;
type State =
  SafetyReply["decisions"][number]["status"] | "Pending" | "Dismissed";
interface Report {
  evidence: Interaction;
  expires: number;
  id: string;
  log: { action: string; at: number }[];
  reader: string;
  reason: Action["reason"];
  status: State;
  until: number;
}
const minute = 60_000;
const day = 1440 * minute;
const unavailable = "Interaction unavailable.";
const command = z.tuple([
  z.enum(["restrict", "dismiss", "restore", "uphold"]),
  z.uuid(),
]);
function active(report: Report) {
  return (
    report.status === "Restricted" ||
    report.status === "Appealed" ||
    report.status === "Upheld"
  );
}

// Synthetic loopback sessions only. All keys and clocks belong to the server.
export class Moderation {
  private readonly recent = new Map<string, Interaction[]>();
  private readonly mutes = new Map<
    string,
    Map<string, { name: string; ref: string; until: number }>
  >();
  private readonly cases = new Map<string, Report>();
  private readonly limits = new WeakMap<Client, number[]>();
  private readonly now: () => number;
  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  sweep() {
    const now = this.now();
    for (const [id, items] of this.recent) {
      const retained = items.filter((item) => item.at + 5 * minute > now);
      if (retained.length) {
        this.recent.set(id, retained);
      } else {
        this.recent.delete(id);
      }
    }
    for (const [id, peers] of this.mutes) {
      for (const [peer, mute] of peers) {
        if (mute.until <= now) {
          peers.delete(peer);
        }
      }
      if (!peers.size) {
        this.mutes.delete(id);
      }
    }
    for (const [id, report] of this.cases) {
      if (report.expires <= now) {
        this.cases.delete(id);
      } else if (active(report) && report.until <= now) {
        report.status = "Expired";
        report.log.push({ action: "expire", at: report.until });
      }
    }
  }
  restricted(id: string) {
    for (const report of this.cases.values()) {
      if (
        report.evidence.from === id &&
        active(report) &&
        this.now() < report.until
      ) {
        return true;
      }
    }
    return false;
  }
  allows(from: string, to: string) {
    return (
      !this.restricted(from) &&
      (this.mutes.get(to)?.get(from)?.until ?? 0) <= this.now()
    );
  }
  // Call only for a server-authorized delivery. A reference belongs to one recipient.
  observe(
    from: string,
    to: string,
    name: string,
    channel: Interaction["channel"],
    text: string
  ) {
    if (from === to || !this.allows(from, to)) {
      return;
    }
    const items = this.recent.get(to) ?? [];
    const ref = randomUUID();
    items.unshift({
      from,
      name,
      ref,
      channel,
      text: text.slice(0, 256),
      at: this.now(),
      reported: false,
    });
    items.length = Math.min(12, items.length);
    this.recent.set(to, items);
    return ref;
  }
  private report(reader: string, item: Interaction, intent: Action) {
    if (item.reported) {
      return "Already reported.";
    }
    const own = Array.from(this.cases.values()).filter(
      (entry) => entry.reader === reader
    );
    if (
      this.cases.size >= 128 ||
      own.length >= 12 ||
      own.filter((entry) => entry.expires - day + minute > this.now()).length >=
        3
    ) {
      return "Report limit reached. Try again later.";
    }
    const id = randomUUID();
    item.reported = true;
    this.cases.set(id, {
      id,
      reader,
      evidence: item,
      reason: intent.reason,
      status: "Pending",
      until: 0,
      expires: this.now() + day,
      log: [{ action: "report", at: this.now() }],
    });
    return "Report received.";
  }
  private apply(reader: string, intent: SafetyIntent) {
    if (intent.action === "list") {
      return "";
    }
    if (intent.action === "appeal") {
      const entry = this.cases.get(intent.id);
      if (entry?.evidence.from !== reader || entry.status !== "Restricted") {
        return unavailable;
      }
      entry.status = "Appealed";
      entry.log.push({ action: "appeal", at: this.now() });
      return "Appeal received.";
    }
    const peers =
      this.mutes.get(reader) ??
      new Map<string, { name: string; ref: string; until: number }>();
    if (intent.action === "unmute") {
      for (const [key, mute] of peers) {
        if (mute.ref === intent.ref) {
          peers.delete(key);
          return "Player unmuted.";
        }
      }
      return unavailable;
    }
    const item = this.recent
      .get(reader)
      ?.find((candidate) => candidate.ref === intent.ref);
    if (!item) {
      return unavailable;
    }
    if (intent.action === "report") {
      return this.report(reader, item, intent);
    }
    if (peers.size >= 32) {
      return "Mute list full.";
    }
    peers.set(item.from, {
      name: item.name,
      ref: item.ref,
      until: this.now() + day,
    });
    this.mutes.set(reader, peers);
    return "Player muted for you.";
  }
  request(reader: string, raw: unknown): SafetyReply {
    this.sweep();
    const intent = safetyIntent.safeParse(raw);
    const message = intent.success
      ? this.apply(reader, intent.data)
      : unavailable;
    const muted = this.mutes.get(reader);
    const result: SafetyReply = {
      message,
      recent: (this.recent.get(reader) ?? []).map(
        ({ name, ref, channel, text, reported, from }) => ({
          name,
          ref,
          channel,
          sample: text.slice(0, 48),
          reported,
          muted: Boolean(muted?.has(from)),
        })
      ),
      mutes: Array.from(muted?.values() ?? [], ({ name, ref }) => ({
        name,
        ref,
      })),
      receipts: [],
      decisions: [],
    };
    for (const { reader: owner, id, status, evidence } of this.cases.values()) {
      if (owner === reader) {
        result.receipts.unshift({ id, closed: status !== "Pending" });
      }
      if (
        evidence.from === reader &&
        status !== "Pending" &&
        status !== "Dismissed"
      ) {
        result.decisions.unshift({ id, status });
      }
    }
    return result;
  }
  receive(id: string | undefined, client: Client, raw: unknown) {
    if (!id) {
      return;
    }
    const now = this.now();
    const recent =
      this.limits.get(client)?.filter((at) => at > now - 2000) ?? [];
    if (recent.length >= 8) {
      return;
    }
    this.limits.set(client, [...recent, now]);
    client.send(SAFETY, this.request(id, raw));
  }
  // Never expose this method as a room action or an HTTP endpoint.
  review(line: string) {
    this.sweep();
    if (line === "queue") {
      return JSON.stringify(
        Array.from(
          this.cases.values(),
          ({ id, evidence: { at, channel, text }, status, reason, log }) => ({
            id,
            at,
            channel,
            text,
            status,
            reason,
            log,
          })
        )
      );
    }
    const parsed = command.safeParse(line.split(" "));
    if (!parsed.success) {
      return unavailable;
    }
    const [action, key] = parsed.data;
    const entry = this.cases.get(key);
    if (!entry) {
      return unavailable;
    }
    if (action === "restrict" && entry.status === "Pending") {
      entry.status = "Restricted";
      entry.until = Math.min(this.now() + 15 * minute, entry.expires);
    } else if (action === "dismiss" && entry.status === "Pending") {
      entry.status = "Dismissed";
    } else if (action === "restore" && active(entry)) {
      entry.status = "Restored";
    } else if (action === "uphold" && entry.status === "Appealed") {
      entry.status = "Upheld";
    } else {
      return unavailable;
    }
    entry.log.push({ action, at: this.now() });
    return "Updated.";
  }
}
