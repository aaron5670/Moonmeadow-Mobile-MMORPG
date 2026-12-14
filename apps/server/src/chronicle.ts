import type { SealBook } from "@rpg/protocol";
import { sealBook } from "@rpg/protocol";
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";
import type { Writer } from "./harvest-storage.ts";
import { withWriter } from "./harvest-storage.ts";

export async function initializeChronicle(sql: TransactionSql, schema: string) {
  await sql`create table if not exists ${sql(`${schema}.chronicle`)}(
 event_id uuid primary key, world_id text not null references ${sql(`${schema}.worlds`)}(id),
 won_at bigint not null check(won_at>0))`;
  await sql`create table if not exists ${sql(`${schema}.seals`)}(
 event_id uuid references ${sql(`${schema}.chronicle`)}(event_id),
 guest_id uuid references ${sql(`${schema}.guests`)}(id),
 claimed boolean not null default false,primary key(event_id,guest_id))`;
  await sql`create index if not exists seals_guest on ${sql(`${schema}.seals`)}(guest_id)`;
}

export interface Chronicle {
  book: (guest: string) => Promise<SealBook>;
  claim: (account: Writer, id: string) => Promise<boolean>;
  finish: (id: string, helpers: string[], at: number) => Promise<void>;
  latest: number;
}
export async function chronicleStore(
  sql: Sql | TransactionSql,
  schema: string
): Promise<Chronicle> {
  const events = sql(`${schema}.chronicle`);
  const seals = sql(`${schema}.seals`);
  const latest = async () => {
    const [row] =
      await sql`select coalesce(max(won_at),0)::float8 as latest from ${events} where world_id='maanweide'`;
    return z.object({ latest: z.int().nonnegative() }).parse(row).latest;
  };
  const store: Chronicle = {
    latest: await latest(),
    async finish(id, helpers, at) {
      // One statement publishes the village memory and all rights together. A retried finish cannot append helpers.
      await sql`with won as (
 insert into ${events}(event_id,world_id,won_at) values(${id},'maanweide',${at})
 on conflict do nothing returning event_id)
 insert into ${seals}(event_id,guest_id)
 select distinct event_id, helper::uuid from won cross join jsonb_array_elements_text(${sql.json(helpers)}::jsonb) as helper`;
      this.latest = await latest();
    },
    async book(guest) {
      const [row] = await sql`select
 (array_agg(event_id order by won_at,event_id) filter (where not claimed))[1] as pending,
 count(*) filter(where claimed)::int as seals,
 coalesce(max(won_at) filter(where claimed),0)::float8 as last
 from ${seals} join ${events} using(event_id)
 where guest_id=${guest} and world_id='maanweide'`;
      return sealBook.parse(row);
    },
    claim(account, id) {
      return withWriter(
        sql,
        schema,
        account,
        async (tx) => {
          const result =
            await tx`update ${seals} set claimed=true where event_id=${id}
 and guest_id=${account.id} and not claimed returning event_id`;
          return result.length === 1;
        },
        false
      );
    },
  };
  return store;
}

export function previewChronicle(): Chronicle {
  const wins = new Map<string, number>();
  const journals = new Map<string, Map<string, boolean>>();
  return {
    latest: 0,
    finish(id, helpers, at) {
      if (!wins.has(id)) {
        wins.set(id, at);
        this.latest = Math.max(this.latest, at);
        for (const helper of helpers) {
          const journal = journals.get(helper) ?? new Map<string, boolean>();
          journal.set(id, false);
          journals.set(helper, journal);
        }
      }
      return Promise.resolve();
    },
    book(guest) {
      const book: SealBook = { pending: null, seals: 0, last: 0 };
      for (const [id, claimed] of journals.get(guest) ?? []) {
        if (claimed) {
          book.seals += 1;
          book.last = Math.max(book.last, wins.get(id) ?? 0);
        } else {
          book.pending ??= id;
        }
      }
      return Promise.resolve(book);
    },
    claim(account, id) {
      const journal = journals.get(account.id);
      if (journal?.get(id) !== false) {
        return Promise.resolve(false);
      }
      journal.set(id, true);
      return Promise.resolve(true);
    },
  };
}
