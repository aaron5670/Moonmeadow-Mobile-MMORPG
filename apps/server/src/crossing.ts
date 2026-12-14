import type { CrossingIntent, Inventory, Player } from "@rpg/protocol";
import { atWorksite, crossing } from "@rpg/protocol";
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";
import type { Writer } from "./harvest-storage.ts";
import { saveInventory } from "./harvest-storage.ts";

interface Builder {
  account: Writer | undefined;
  inventory: Inventory;
  player: InstanceType<typeof Player>;
}

export async function initializeCrossing(sql: TransactionSql, schema: string) {
  await sql`create table if not exists ${sql(`${schema}.crossing_parts`)} (
 world_id text not null references ${sql(`${schema}.worlds`)}(id),
 project text not null, socket smallint not null check(socket between 1 and 3),
 guest_id uuid not null references ${sql(`${schema}.guests`)}(id),
 request_id uuid not null,
 primary key(world_id, project, socket), unique(world_id,project,request_id))`;
}

export async function crossingStore(sql: Sql | TransactionSql, schema: string) {
  const parts = sql(`${schema}.crossing_parts`);
  const world = "maanweide",
    project = "willowbrook";
  const read = async () => {
    const [row] =
      await sql`select count(*)::int as revision from ${parts} where world_id=${world} and project=${project}`;
    return z
      .object({ revision: z.int().min(0).max(crossing.sections) })
      .parse(row).revision;
  };
  return {
    initial: await read(),
    read,
    fit(
      account: Writer,
      previous: Inventory,
      next: Inventory,
      intent: CrossingIntent
    ) {
      return saveInventory(sql, schema, account, previous, next, async (tx) => {
        // Always lock the writer before the world. The committed parts are the revision.
        await tx`select id from ${tx(`${schema}.worlds`)} where id=${world} for update`;
        const rows =
          await tx`insert into ${parts}(world_id,project,socket,guest_id,request_id)
      select ${world},${project},${intent.revision + 1},${account.id},${intent.requestId}
      where (select count(*) from ${parts} where world_id=${world} and project=${project})=${intent.revision}
      on conflict do nothing returning socket`;
        return rows.length === 1;
      });
    },
  };
}

type Ledger = Awaited<ReturnType<typeof crossingStore>>;
export class Crossing {
  private readonly ledger: Ledger | undefined;
  private readonly used = new Set<string>();
  revision: number;
  constructor(ledger?: Ledger) {
    this.ledger = ledger;
    this.revision = ledger?.initial ?? 0;
  }
  async build(actor: Builder, intent: CrossingIntent) {
    const { player, inventory, account } = actor;
    if (!player.hp || player.swing || !atWorksite(player)) {
      return "Move closer to the crossing.";
    }
    if (this.revision !== intent.revision) {
      return "The crossing has changed.";
    }
    if (this.used.has(intent.requestId)) {
      return "That request was already used.";
    }
    if (!inventory.wood) {
      return "Gather 1 wood from the trees on the left.";
    }
    const { wood, ...next } = inventory;
    const updated = wood > 1 ? { ...next, wood: wood - 1 } : next;
    if (this.ledger) {
      try {
        if (
          !(
            account &&
            (await this.ledger.fit(account, inventory, updated, intent))
          )
        ) {
          this.revision = Math.max(this.revision, await this.ledger.read());
          return "Crossing changed or save expired. Check your map.";
        }
      } catch (error) {
        const revision = await this.ledger.read();
        this.revision = Math.max(this.revision, revision);
        throw error;
      }
    }
    this.used.add(intent.requestId);
    this.revision = Math.max(this.revision, intent.revision + 1);
    actor.inventory = updated;
    return this.revision === crossing.sections
      ? "Crossing open! Walk right to the lookout."
      : "Section fitted!";
  }
}
