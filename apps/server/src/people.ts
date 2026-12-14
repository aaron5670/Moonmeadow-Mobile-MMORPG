import type { Client } from "@colyseus/core";
import type { PeopleReply, WorldState } from "@rpg/protocol";
import { PEOPLE, peopleIntent, signalNearby } from "@rpg/protocol";
import type { HomeRecord } from "./home-storage.ts";
import type { Account, Housing } from "./housing.ts";

export class People {
  private readonly housing: Housing;
  private readonly recent = new WeakMap<
    Client,
    { until: number; names: Map<string, string> }
  >();
  private readonly busy = new WeakSet<Account>();
  private readonly next = new WeakMap<Account, number>();
  constructor(housing: Housing) {
    this.housing = housing;
  }
  // Hold exactly the names this player saw. A departing visitor cannot
  // escape a block by dropping the socket while the panel is open.
  private panel(
    world: WorldState,
    client: Client,
    account: Account,
    home: HomeRecord | undefined,
    message: string
  ) {
    const self = world.players.get(client.sessionId);
    if (!self) {
      return;
    }
    const names = new Map<string, string>();
    for (const [session, player] of world.players) {
      const id = this.housing.identity(session);
      if (id && id !== account.id && signalNearby(world.area, self, player)) {
        names.set(player.name, id);
      }
    }
    const nearby = Array.from(names.keys());
    const host = home && home.owner !== account.id ? home.name : undefined;
    if (home && host) {
      names.set(host, home.owner);
    }
    this.recent.set(client, { until: performance.now() + 60_000, names });
    const blocked = this.housing.store.blocks
      .list(account.id)
      .map((person) => person.name);
    client.send(PEOPLE, {
      nearby,
      blocked,
      host,
      message,
    } satisfies PeopleReply);
  }
  async receive(
    world: WorldState,
    client: Client,
    account: Account | undefined,
    raw: unknown,
    home?: HomeRecord
  ) {
    if (
      !(account && world.players.has(client.sessionId)) ||
      this.busy.has(account)
    ) {
      return;
    }
    const send = (message: string) =>
      this.panel(world, client, account, home, message);
    const intent = peopleIntent.safeParse(raw);
    if (!intent.success) {
      send("Invalid player request.");
      return;
    }
    if (intent.data.action === "list") {
      send("");
      return;
    }
    const now = performance.now();
    const { name, action } = intent.data;
    const block = action === "block";
    const { blocks } = this.housing.store;
    const seen = this.recent.get(client);
    const id = block
      ? seen?.names.get(name)
      : blocks.list(account.id).find((person) => person.name === name)?.id;
    if (!(id && seen) || seen.until < now) {
      send("Refresh the player list and try again.");
      return;
    }
    if ((this.next.get(account) ?? 0) > now) {
      send("Wait a moment and try again.");
      return;
    }
    this.next.set(account, now + 500);
    this.busy.add(account);
    try {
      const homes = await blocks.change(account, { id, name }, block);
      if (!homes) {
        send("Change refused. Check your list of up to 100 blocked players.");
        return;
      }
      if (block) {
        this.housing.parties.block(account.id, id);
        this.housing.friends.block(account.id, id);
      }
      try {
        send(block ? `${name} blocked.` : `${name} unblocked.`);
      } finally {
        for (const address of homes) {
          this.housing.revoke(
            address.id,
            address.owner === account.id ? id : account.id
          );
        }
      }
    } catch {
      send("Could not save your change. Try again.");
    } finally {
      this.busy.delete(account);
    }
  }
}
