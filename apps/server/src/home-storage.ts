import { createHash, randomUUID } from "node:crypto";
import type {
  DirectoryQuery,
  HomeSummary,
  Inventory,
  Visibility,
} from "@rpg/protocol";
import { appearance, motifs } from "@rpg/protocol";
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";
import { Blocks, blockStorage } from "./blocks.ts";
import { garden, newGarden } from "./farm.ts";
import { FriendStore, friendStorage } from "./friend-storage.ts";
import type { Writer } from "./harvest-storage.ts";
import { saveInventory, withWriter } from "./harvest-storage.ts";

const summary = z.object({
  id: z.uuid(),
  name: appearance.shape.name,
  motif: z.enum(motifs),
  pinned: z.boolean(),
});
const record = summary.omit({ pinned: true }).extend({
  owner: z.uuid(),
  visibility: z.enum(["public", "private"]),
  garden,
  revision: z.int().positive(),
  accessRevision: z.int().positive(),
});
export type HomeRecord = z.infer<typeof record>;
export interface HomeStore {
  blocks: Blocks;
  create: (
    account: Writer,
    name: string,
    visibility: Visibility
  ) => Promise<HomeRecord | undefined>;
  favorite: (account: Writer, id: string, pin: boolean) => Promise<boolean>;
  friends: FriendStore;
  get: (id: string) => Promise<HomeRecord | undefined>;
  list: (owner: string, query: DirectoryQuery) => Promise<HomeSummary[]>;
  own: (owner: string) => Promise<HomeRecord | undefined>;
  save: (
    account: Writer,
    previous: Inventory,
    bag: Inventory,
    home: HomeRecord
  ) => Promise<boolean>;
  settings: (account: Writer, home: HomeRecord) => Promise<boolean>;
}

const pinLimit = 6;
function pivot(mode: DirectoryQuery["mode"]) {
  if (mode === "walk") {
    const day = Math.floor(Date.now() / 86_400_000);
    return createHash("sha256").update(String(day)).digest("hex").slice(0, 32);
  }
  return mode === "random" ? randomUUID().replaceAll("-", "") : undefined;
}

async function directory(
  sql: Sql | TransactionSql,
  schema: string,
  owner: string,
  { mode, after, name }: DirectoryQuery
) {
  const start = pivot(mode);
  const limit = mode === "random" ? 1 : 12;
  const page = sql`select h.id,g.look->>'name' as name,h.motif,f.home_id is not null as pinned
    from ${sql(`${schema}.homes`)} h join ${sql(`${schema}.guests`)} g on g.id=h.owner
    left join ${sql(`${schema}.favorites`)} f on f.home_id=h.id and f.guest_id=${owner}
    where h.world_id='maanweide' and h.visibility='public' and h.owner<>${owner}
    and not exists(select 1 from ${sql(`${schema}.blocks`)} b where
      (b.actor=${owner} and b.target=h.owner) or (b.target=${owner} and b.actor=h.owner))
    and (g.password_hash is not null or g.expires_at>statement_timestamp())
    ${name ? sql`and g.name_key=${name.toLowerCase()}` : sql``}
    ${after ? sql`and h.id>${after}` : sql``}`;
  if (!start) {
    return summary.array().parse(
      await sql`${page}
      ${mode === "favorites" ? sql`and f.home_id is not null` : sql``} order by h.id limit 12`
    );
  }
  // Two indexed ranges wrap around a shared daily (or random) UUID. Only
  // the bounded candidate pages are sorted. Pinned neighbors lead the walk.
  const walk = mode === "walk";
  const excludePins = walk ? sql`and f.home_id is null` : sql``;
  const rows = await sql`select * from (
    ${walk ? sql`( ${page} and f.home_id is not null order by h.id limit 6 ) union all` : sql``}
    ( ${page} and h.id>=${start} ${excludePins} order by h.id limit ${limit} )
    union all
    ( ${page} and h.id<${start} ${excludePins} order by h.id limit ${limit} )
  ) candidates order by ${walk ? sql`pinned desc,` : sql``} (id<${start}),id limit ${limit}`;
  return summary.array().parse(rows);
}

async function readHome(
  sql: Sql | TransactionSql,
  schema: string,
  key: "owner" | "id",
  value: string
) {
  const [row] =
    await sql`select h.id,h.owner,h.visibility,h.motif,h.revision,h.access_revision as "accessRevision",
    h.garden,g.look->>'name' as name from ${sql(`${schema}.homes`)} h
    join ${sql(`${schema}.guests`)} g on g.id=h.owner and g.world_id=h.world_id
    where h.${sql(key)}=${value} and h.world_id='maanweide' and h.layout=1
    and (g.password_hash is not null or g.expires_at>statement_timestamp())`;
  return row ? record.parse(row) : undefined;
}

export async function homeStorage(
  sql: Sql | TransactionSql,
  schema: string
): Promise<HomeStore> {
  const homes = sql(`${schema}.homes`);
  const guests = sql(`${schema}.guests`);
  const favorites = sql(`${schema}.favorites`);
  const blocks = await blockStorage(sql, schema);
  return {
    blocks,
    friends: await friendStorage(sql, schema, blocks),
    own: (owner) => readHome(sql, schema, "owner", owner),
    get: (id) => readHome(sql, schema, "id", id),
    list: (owner, query) => directory(sql, schema, owner, query),
    create(account, name, visibility) {
      return withWriter(
        sql,
        schema,
        account,
        async (tx) => {
          await tx`insert into ${homes}(owner,world_id,visibility,garden)
          select id,world_id,${visibility},${tx.json(newGarden(name))} from ${guests}
          where id=${account.id} and look->>'name'=${name}
          on conflict(owner) do nothing`;
          return readHome(tx, schema, "owner", account.id);
        },
        undefined
      );
    },
    save(account, previous, bag, home) {
      return saveInventory(sql, schema, account, previous, bag, async (tx) => {
        const changed =
          await tx`update ${homes} set garden=${tx.json(garden.parse(home.garden))},revision=revision+1
          where id=${home.id} and owner=${account.id} and revision=${home.revision}`;
        return changed.count === 1;
      });
    },
    settings(account, home) {
      return withWriter(
        sql,
        schema,
        account,
        async (tx) => {
          const changed =
            await tx`update ${homes} set visibility=${home.visibility},motif=${home.motif},access_revision=access_revision+1
          where id=${home.id} and owner=${account.id} and access_revision=${home.accessRevision}`;
          if (changed.count !== 1) {
            return false;
          }
          if (home.visibility === "private") {
            await tx`delete from ${favorites} where home_id=${home.id}`;
          }
          return true;
        },
        false
      );
    },
    favorite(account, id, pin) {
      return withWriter(
        sql,
        schema,
        account,
        async (tx) => {
          // Share the settings lock so closing the gate cannot strand an invisible pin.
          const target =
            await tx`select 1 from ${homes} h join ${guests} g on g.id=h.owner
          where h.id=${id} and h.owner<>${account.id} and h.visibility='public'
          and h.world_id='maanweide' and (g.password_hash is not null or g.expires_at>clock_timestamp()) for share of h`;
          if (!target.length) {
            return false;
          }
          const denied =
            await tx`select 1 from ${tx(`${schema}.blocks`)} b join ${homes} h on h.id=${id}
            where (b.actor=${account.id} and b.target=h.owner) or (b.target=${account.id} and b.actor=h.owner)`;
          if (denied.length) {
            return false;
          }
          if (!pin) {
            await tx`delete from ${favorites} where guest_id=${account.id} and home_id=${id}`;
            return true;
          }
          // Expired unregistered hosts no longer count against a player's limit.
          await tx`delete from ${favorites} f using ${homes} h,${guests} g
          where f.guest_id=${account.id} and h.id=f.home_id and g.id=h.owner
          and g.password_hash is null and g.expires_at<=clock_timestamp()`;
          const rows = await tx`insert into ${favorites}(guest_id,home_id)
          select ${account.id},${id} where (select count(*) from ${favorites}
            where guest_id=${account.id} and home_id<>${id})<${pinLimit}
          on conflict do nothing returning home_id`;
          return rows.length === 1;
        },
        false
      );
    },
  };
}

export function memoryHomes(): HomeStore {
  const homes = new Map<string, HomeRecord>();
  const owners = new Map<string, string>();
  const favorites = new Map<string, Set<string>>();
  const blocks = new Blocks((account, target, block) => {
    if (account.id !== account.writer) {
      return Promise.resolve(undefined);
    }
    const addresses: { id: string; owner: string }[] = [];
    if (block) {
      for (const [owner, visitor] of [
        [account.id, target.id],
        [target.id, account.id],
      ] as const) {
        const id = owners.get(owner);
        if (id) {
          favorites.get(visitor)?.delete(id);
          addresses.push({ id, owner });
        }
      }
    }
    return Promise.resolve(addresses);
  });
  const read = (id: string) => structuredClone(homes.get(id));
  return {
    blocks,
    friends: new FriendStore(blocks),
    own: (owner) => Promise.resolve(read(owners.get(owner) ?? "")),
    get: (id) => Promise.resolve(read(id)),
    create({ id: owner, writer }, name, visibility) {
      if (owner !== writer) {
        return Promise.resolve(undefined);
      }
      let id = owners.get(owner);
      if (!id) {
        id = randomUUID();
        owners.set(owner, id);
        homes.set(id, {
          id,
          owner,
          name,
          visibility,
          motif: "pumpkin",
          garden: newGarden(name),
          revision: 1,
          accessRevision: 1,
        });
      }
      return Promise.resolve(read(id));
    },
    save({ id, writer }, _previous, _bag, home) {
      const current = homes.get(home.id);
      if (
        id !== writer ||
        current?.owner !== id ||
        current.revision !== home.revision
      ) {
        return Promise.resolve(false);
      }
      current.garden = garden.parse(home.garden);
      current.revision += 1;
      return Promise.resolve(true);
    },
    settings({ id, writer }, home) {
      const current = homes.get(home.id);
      if (
        id !== writer ||
        current?.owner !== id ||
        current.accessRevision !== home.accessRevision
      ) {
        return Promise.resolve(false);
      }
      current.visibility = home.visibility;
      current.motif = home.motif;
      current.accessRevision += 1;
      if (current.visibility === "private") {
        for (const pins of favorites.values()) {
          pins.delete(home.id);
        }
      }
      return Promise.resolve(true);
    },
    favorite(account, id, pin) {
      const current = homes.get(id);
      if (
        account.id !== account.writer ||
        current?.visibility !== "public" ||
        blocks.denied(account.id, current.owner) ||
        current.owner === account.id
      ) {
        return Promise.resolve(false);
      }
      const pins = favorites.get(account.id) ?? new Set<string>();
      if (pin) {
        if (pins.size >= pinLimit || pins.has(id)) {
          return Promise.resolve(false);
        }
        pins.add(id);
        favorites.set(account.id, pins);
      } else {
        pins.delete(id);
      }
      return Promise.resolve(true);
    },
    list(owner, { mode, after, name }) {
      const start = pivot(mode);
      const pins = favorites.get(owner);
      const results: HomeSummary[] = [];
      for (const home of homes.values()) {
        const { id, motif } = home;
        const pinned = pins?.has(id) ?? false;
        if (
          blocks.denied(owner, home.owner) ||
          home.owner === owner ||
          home.visibility !== "public" ||
          (mode === "favorites" && !pinned) ||
          (after && id <= after) ||
          (name && home.name.toLowerCase() !== name.toLowerCase())
        ) {
          continue;
        }
        results.push({ id, motif, pinned, name: home.name });
      }
      results.sort((a, b) => {
        if (mode === "walk" && a.pinned !== b.pinned) {
          return Number(b.pinned) - Number(a.pinned);
        }
        if (start) {
          const order =
            Number(a.id.replaceAll("-", "") < start) -
            Number(b.id.replaceAll("-", "") < start);
          if (order) {
            return order;
          }
        }
        return a.id.localeCompare(b.id);
      });
      return Promise.resolve(results.slice(0, mode === "random" ? 1 : 12));
    },
  };
}
