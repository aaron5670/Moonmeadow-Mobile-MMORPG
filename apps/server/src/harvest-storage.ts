import type { Inventory, Material } from "@rpg/protocol";
import {
  extras,
  goodsFromFarm,
  INGREDIENTS,
  PRODUCTS,
  RELICS,
} from "@rpg/protocol";
import type { ISql } from "postgres";
import { z } from "zod";

interface Writer {
  id: string;
  writer: string;
}

const harvest = z.object({
  node: z.int(),
  drop: z.uuid().nullable(),
  ready: z.number(),
});
export type Harvest = z.infer<typeof harvest>;

export async function initializeHarvest(sql: ISql, schema: string) {
  await sql`create table if not exists ${sql(`${schema}.harvests`)} (
    node integer primary key,
    token uuid,
    ready bigint not null
  )`;
  await sql`create table if not exists ${sql(`${schema}.inventory`)} (
    guest_id uuid references ${sql(`${schema}.guests`)}(id) on delete cascade,
    item text not null,
    quantity integer not null check (quantity > 0),
    primary key(guest_id, item)
  )`;
}

export async function harvestStorage(sql: ISql, schema: string) {
  // Early worlds stored the same UUID in "drop". Resolve the identifier once at startup.
  const columns = await sql`select 1 from information_schema.columns
    where table_schema=${schema} and table_name='harvests' and column_name='token'`;
  const token = sql(columns.length ? "token" : "drop");
  const guests = sql(`${schema}.guests`);
  const harvests = sql(`${schema}.harvests`);
  const items = sql(`${schema}.inventory`);
  const stack = z.object({
    item: z.enum([
      ...INGREDIENTS,
      ...PRODUCTS,
      ...RELICS,
      ...extras,
      ...goodsFromFarm,
    ]),
    quantity: z.int().positive(),
  });
  const result = z.object({ quantity: z.int().positive() });
  return {
    async inventory(id: string) {
      const inventory: Inventory = {};
      const rows =
        await sql`select item, quantity from ${items} where guest_id=${id}`;
      for (const { item, quantity } of stack.array().parse(rows)) {
        inventory[item] = quantity;
      }
      return inventory;
    },
    async activeHarvests(now: number) {
      return harvest
        .array()
        .parse(
          await sql`select node, ${token} as "drop", ready::float8 from ${harvests} where ready>${now}`
        );
    },
    async readHarvest(node: number) {
      const [row] =
        await sql`select node, ${token} as "drop", ready::float8 from ${harvests} where node=${node}`;
      return row && harvest.parse(row);
    },
    async harvest(
      account: Writer,
      node: number,
      drop: string,
      ready: number,
      now: number
    ) {
      const rows = await sql`
        insert into ${harvests} as h(node, ${token}, ready)
          select ${node}, ${drop}, ${ready} from ${guests}
          where id=${account.id} and writer=${account.writer} and expires_at>clock_timestamp()
          for update
        on conflict(node) do update set ${token}=excluded.${token}, ready=excluded.ready
          where h.ready<=${now}
        returning node`;
      return rows.length === 1;
    },
    async collect(
      account: Writer,
      node: number,
      drop: string,
      now: number,
      item: Material,
      amount = 1
    ) {
      // Lock the active writer first. Consuming the drop and awarding its stack
      // happen in one statement, so an error rolls both changes back.
      const [row] = await sql`
        with owner as materialized (
          select id from ${guests}
          where id=${account.id} and writer=${account.writer} and expires_at>clock_timestamp()
          for update
        ), consumed as (
          update ${harvests} set ${token}=null
          from owner
          where node=${node} and ${token}=${drop} and ready>${now}
          returning owner.id
        )
        insert into ${items} as stacks(guest_id, item, quantity)
          select id, ${item}, ${amount} from consumed
        on conflict(guest_id, item) do update set quantity=stacks.quantity+excluded.quantity
        returning quantity`;
      return row && result.parse(row).quantity;
    },
  };
}

export type HarvestStore = Awaited<ReturnType<typeof harvestStorage>>;
