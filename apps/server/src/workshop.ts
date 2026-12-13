import type { Inventory, Training, Work } from "@rpg/protocol";
import {
  BUILDINGS,
  COLUMNS,
  INGREDIENTS,
  materialAt,
  ROWS,
  recipes,
} from "@rpg/protocol";
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";
import type { Planting } from "./farm.ts";
import { deed } from "./farm.ts";

const building = z.object({
  node: z
    .int()
    .min(0)
    .max(COLUMNS * ROWS - 1),
  owner: z.uuid(),
  item: z.enum(BUILDINGS),
});
type Structure = z.infer<typeof building>;
interface Builder {
  id: string;
  writer: string;
}
interface Change {
  bag: Inventory;
  placed?: Structure;
  planting?: Planting;
  removed?: number;
}
const solid = /^[1-7]$/u;

function craft(bag: Inventory, item: keyof typeof recipes): Change | string {
  if (!BUILDINGS.some((key) => key === item) && bag[item]) {
    return "Already owned.";
  }
  for (const material of INGREDIENTS) {
    const cost = recipes[item][material];
    if (!cost) {
      continue;
    }
    const left = (bag[material] ?? 0) - cost;
    if (left < 0) {
      return "Not enough materials.";
    }
    if (left) {
      bag[material] = left;
    } else {
      delete bag[material];
    }
  }
  bag[item] = (bag[item] ?? 0) + 1;
  return { bag };
}

function change(
  work: Exclude<Work, Training>,
  inventory: Inventory,
  node: number,
  owner: string,
  current: Structure | undefined
): Change | string {
  const bag = { ...inventory };
  if (work.action === "craft") {
    return craft(bag, work.item);
  }
  if (work.action === "pack") {
    if (current?.owner !== owner) {
      return "You have nothing to pack up here.";
    }
    bag[current.item] = (bag[current.item] ?? 0) + 1;
    return { bag, removed: node };
  }
  if (current) {
    return "This spot is occupied.";
  }
  const count = bag[work.item];
  if (!count) {
    return "Craft this item first.";
  }
  if (count === 1) {
    delete bag[work.item];
  } else {
    bag[work.item] = count - 1;
  }
  return { bag, placed: { node, owner, item: work.item } };
}

async function savePlot(
  tx: TransactionSql,
  schema: string,
  owner: string,
  { plot, revision, garden }: Planting
) {
  const farms = tx(`${schema}.homesteads`);
  const rows =
    revision === 0
      ? await tx`insert into ${farms}(plot,owner,garden) values(${plot},${owner},${tx.json(garden)}) on conflict do nothing returning plot`
      : await tx`update ${farms} set garden=${tx.json(garden)},revision=revision+1 where plot=${plot} and owner=${owner} and revision=${revision} returning plot`;
  return rows.length === 1;
}
// A single action may change either a farm or one building alongside its inventory.
async function updateWorld(
  tx: TransactionSql,
  schema: string,
  owner: string,
  result: Change
) {
  if (result.planting) {
    return savePlot(tx, schema, owner, result.planting);
  }
  const table = tx(`${schema}.buildings`);
  if (result.placed) {
    const rows =
      await tx`insert into ${table}(node,owner,item) values(${result.placed.node},${owner},${result.placed.item}) on conflict(node) do nothing returning node`;
    return rows.length === 1;
  }
  if (result.removed !== undefined) {
    const rows =
      await tx`delete from ${table} where node=${result.removed} and owner=${owner} returning node`;
    return rows.length === 1;
  }
  return true;
}
export async function workshopStorage(
  sql: Sql | TransactionSql,
  schema: string
) {
  const plotsTable = sql(`${schema}.homesteads`);
  const plots = deed
    .array()
    .parse(await sql`select plot,owner,revision,garden from ${plotsTable}`);
  const table = sql(`${schema}.buildings`);
  const initial = building
    .array()
    .parse(await sql`select node,owner,item from ${table}`);
  return {
    initial,
    plots,
    save(account: Builder, previous: Inventory, result: Change) {
      const commit = async (tx: TransactionSql) => {
        const guests = tx(`${schema}.guests`);
        const items = tx(`${schema}.inventory`);
        const owner =
          await tx`select id from ${guests} where id=${account.id} and writer=${account.writer} and expires_at>clock_timestamp() for update`;
        if (!owner.length) {
          return false;
        }
        // The guest lock also serializes pickups. Reject a stale bag before spending it.
        const match =
          await tx`select 1 where (select coalesce(jsonb_object_agg(item,quantity),'{}'::jsonb) from ${items} where guest_id=${account.id})=${tx.json(previous)}::jsonb`;
        if (!match.length) {
          return false;
        }
        if (!(await updateWorld(tx, schema, account.id, result))) {
          return false;
        }
        await tx`delete from ${items} where guest_id=${account.id}`;
        await tx`insert into ${items}(guest_id,item,quantity) select ${account.id}, key, value::int from jsonb_each_text(${tx.json(result.bag)}::jsonb)`;
        return true;
      };
      return "savepoint" in sql ? sql.savepoint(commit) : sql.begin(commit);
    },
  };
}

export function workshop(
  level: { tiles: string; props: string },
  store?: Awaited<ReturnType<typeof workshopStorage>>
) {
  const structures = new Map(store?.initial.map((row) => [row.node, row]));
  const busy = new Set<number>();
  let version = 0;
  function canBuild(node: number) {
    const prop = level.props.charAt(node);
    const floor = level.tiles.charAt(node);
    const above = level.tiles.charAt(node - COLUMNS);
    return (
      solid.test(floor) &&
      (above === "0" || above === "c") &&
      level.props.charAt(node - COLUMNS) !== "G" &&
      (prop === "." || materialAt(prop, node % COLUMNS) === "fiber")
    );
  }
  return {
    sync(last: number, state: Map<string, string>) {
      if (last === version) {
        return version;
      }
      for (const key of state.keys()) {
        if (!structures.has(Number(key))) {
          state.delete(key);
        }
      }
      for (const [node, row] of structures) {
        state.set(String(node), row.item);
      }
      return version;
    },
    async apply(
      work: Exclude<Work, Training>,
      node: number,
      inventory: Inventory,
      account: Builder
    ) {
      if (work.action === "place" && !canBuild(node)) {
        return "Choose grass or an empty spot on the cave floor.";
      }
      if (busy.has(node)) {
        return "This spot is in use.";
      }
      const result = change(
        work,
        inventory,
        node,
        account.id,
        structures.get(node)
      );
      if (typeof result === "string") {
        return result;
      }
      busy.add(node);
      try {
        if (store && !(await store.save(account, inventory, result))) {
          return "Change rejected. Reconnect to try again.";
        }
        if (result.placed) {
          structures.set(node, result.placed);
        }
        if (result.removed !== undefined) {
          structures.delete(node);
        }
        if (work.action !== "craft") {
          version += 1;
        }
        return result.bag;
      } finally {
        busy.delete(node);
      }
    },
  };
}
