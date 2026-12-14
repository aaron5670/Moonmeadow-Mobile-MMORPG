import { appearance } from "@rpg/protocol";
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";
import type { Writer } from "./harvest-storage.ts";
import { withWriter } from "./harvest-storage.ts";

interface Person {
  id: string;
  name: string;
}
type Persist = (
  account: Writer,
  target: Person,
  block: boolean
) => Promise<{ id: string; owner: string }[] | undefined>;

// One process owns the live world. Keep signal checks synchronous without
// replicating either account identifiers or relationships into a room.
export class Blocks {
  private readonly outgoing = new Map<string, Map<string, string>>();
  private readonly persist: Persist;
  onBlock?: (actor: string, target: string) => void;
  // Order overlapping contact edits on this process without delaying unrelated pairs.
  private readonly edits = new Map<string, Promise<void>>();
  serialize<T>(ids: string[], run: () => Promise<T>) {
    const result = Promise.all(ids.map((id) => this.edits.get(id))).then(run);
    const clear = () => {
      for (const id of ids) {
        if (this.edits.get(id) === pending) {
          this.edits.delete(id);
        }
      }
    };
    const pending = result.then(clear, clear);
    for (const id of ids) {
      this.edits.set(id, pending);
    }
    return result;
  }
  constructor(
    persist: Persist,
    initial: { actor: string; id: string; name: string }[] = []
  ) {
    this.persist = persist;
    for (const { actor, id, name } of initial) {
      this.add(actor, { id, name });
    }
  }
  private add(actor: string, target: Person) {
    const entries = this.outgoing.get(actor) ?? new Map<string, string>();
    entries.set(target.id, target.name);
    this.outgoing.set(actor, entries);
  }
  denied(a: string, b: string) {
    return Boolean(
      this.outgoing.get(a)?.has(b) || this.outgoing.get(b)?.has(a)
    );
  }
  list(actor: string) {
    return Array.from(this.outgoing.get(actor) ?? [], ([id, name]) => ({
      id,
      name,
    }));
  }
  change(account: Writer, target: Person, block: boolean) {
    return this.serialize([account.id, target.id], () =>
      this.update(account, target, block)
    );
  }
  private async update(account: Writer, target: Person, block: boolean) {
    const entries = this.outgoing.get(account.id);
    if (
      account.id === target.id ||
      Boolean(entries?.has(target.id)) === block ||
      (block && (entries?.size ?? 0) >= 100)
    ) {
      return;
    }
    const homes = await this.persist(account, target, block);
    if (!homes) {
      return;
    }
    if (block) {
      this.add(account.id, target);
      this.onBlock?.(account.id, target.id);
    } else {
      entries?.delete(target.id);
      if (!entries?.size) {
        this.outgoing.delete(account.id);
      }
    }
    return homes;
  }
}

export async function blockStorage(sql: Sql | TransactionSql, schema: string) {
  const table = sql(`${schema}.blocks`);
  const guests = sql(`${schema}.guests`);
  const homes = sql(`${schema}.homes`);
  const initial = z
    .array(
      z.object({ actor: z.uuid(), id: z.uuid(), name: appearance.shape.name })
    )
    .parse(
      await sql`select b.actor,b.target as id,g.look->>'name' as name from ${table} b join ${guests} g on b.target=g.id`
    );
  return new Blocks(
    (account, target, block) =>
      withWriter(
        sql,
        schema,
        account,
        async (tx) => {
          const a = account.id;
          const b = target.id;
          if (!block) {
            const deleted =
              await tx`delete from ${table} where actor=${a} and target=${b}`;
            return deleted.count ? [] : undefined;
          }
          // A concurrent pin takes a shared home lock and rechecks policy after it.
          const addresses = z
            .array(z.object({ id: z.uuid(), owner: z.uuid() }))
            .parse(
              await tx`select id,owner from ${homes} where owner in (${a},${b}) order by id for update`
            );
          const added =
            await tx`insert into ${table}(actor,target) select ${a},${b} where (select count(*) from ${table} where actor=${a})<100 on conflict do nothing`;
          if (!added.count) {
            return;
          }
          await tx`delete from ${tx(`${schema}.favorites`)} f using ${homes} h where f.home_id=h.id and ((h.owner=${a} and f.guest_id=${b}) or (h.owner=${b} and f.guest_id=${a}))`;
          await tx`delete from ${tx(`${schema}.friends`)} where
            (a=${a} and b=${b}) or (a=${b} and b=${a})`;
          return addresses;
        },
        undefined
      ),
    initial
  );
}
