import { appearance, FRIEND_LIMIT } from "@rpg/protocol";
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";
import type { Blocks } from "./blocks.ts";
import type { Writer } from "./harvest-storage.ts";
import { withWriter } from "./harvest-storage.ts";

interface Person {
  id: string;
  name: string;
}
type Save = (
  account: Writer,
  value: boolean,
  peer?: string
) => Promise<boolean>;

export class FriendStore {
  private readonly contacts = new Map<string, Map<string, string>>();
  private readonly hidden = new Set<string>();
  private readonly blocks: Blocks;
  private readonly save: Save;
  constructor(
    blocks: Blocks,
    save: Save = (account) => Promise.resolve(account.id === account.writer),
    initial: { a: Person; b: Person }[] = [],
    hidden: string[] = []
  ) {
    this.blocks = blocks;
    this.save = save;
    for (const { a, b } of initial) {
      if (!blocks.denied(a.id, b.id)) {
        this.link(a, b);
      }
    }
    for (const id of hidden) {
      this.hidden.add(id);
    }
    blocks.onBlock = (a, b) => this.forget(a, b);
  }
  private link(a: Person, b: Person) {
    for (const [owner, peer] of [
      [a, b],
      [b, a],
    ] as const) {
      const peers = this.contacts.get(owner.id) ?? new Map<string, string>();
      peers.set(peer.id, peer.name);
      this.contacts.set(owner.id, peers);
    }
  }
  private forget(a: string, b: string) {
    this.contacts.get(a)?.delete(b);
    this.contacts.get(b)?.delete(a);
  }
  list(id: string) {
    return Array.from(this.contacts.get(id) ?? [], ([key, name]) => ({
      id: key,
      name,
    }));
  }
  visible(id: string) {
    return !this.hidden.has(id);
  }
  allowed(a: string, b: string) {
    return Boolean(
      this.contacts.get(a)?.has(b) &&
        this.visible(a) &&
        this.visible(b) &&
        !this.blocks.denied(a, b)
    );
  }
  visibility(actor: Writer, visible: boolean) {
    return this.blocks.serialize([actor.id], async () => {
      if (!(await this.save(actor, visible))) {
        return false;
      }
      if (visible) {
        this.hidden.delete(actor.id);
      } else {
        this.hidden.add(actor.id);
      }
      return true;
    });
  }
  change(actor: Writer & Person, peer: Person, add: boolean) {
    const a = actor.id;
    const b = peer.id;
    return this.blocks.serialize([a, b], async () => {
      if (
        a === b ||
        this.blocks.denied(a, b) ||
        Boolean(this.contacts.get(a)?.has(b)) === add ||
        (add &&
          [a, b].some(
            (id) => (this.contacts.get(id)?.size ?? 0) >= FRIEND_LIMIT
          )) ||
        !(await this.save(actor, add, b))
      ) {
        return false;
      }
      if (add) {
        this.link(actor, peer);
      } else {
        this.forget(a, b);
      }
      return true;
    });
  }
}

export async function friendStorage(
  sql: Sql | TransactionSql,
  schema: string,
  blocks: Blocks
) {
  const friends = sql(`${schema}.friends`);
  const hidden = sql(`${schema}.hidden_presence`);
  const guests = sql(`${schema}.guests`);
  const person = z.object({ id: z.uuid(), name: appearance.shape.name });
  const initial = z.array(z.object({ a: person, b: person })).parse(
    await sql`
    select json_build_object('id',a.id,'name',a.look->>'name') as a,
           json_build_object('id',b.id,'name',b.look->>'name') as b
      from ${friends} f join ${guests} a on a.id=f.a join ${guests} b on b.id=f.b`
  );
  const invisible = z
    .array(z.object({ id: z.uuid() }))
    .parse(await sql`select id from ${hidden}`);
  return new FriendStore(
    blocks,
    (actor, value, peer) =>
      withWriter(
        sql,
        schema,
        actor,
        async (tx) => {
          if (!peer) {
            if (value) {
              await tx`delete from ${hidden} where id=${actor.id}`;
            } else {
              await tx`insert into ${hidden}(id) values(${actor.id}) on conflict do nothing`;
            }
            return true;
          }
          const [a, b] =
            actor.id < peer
              ? ([actor.id, peer] as const)
              : ([peer, actor.id] as const);
          if (!value) {
            await tx`delete from ${friends} where a=${a} and b=${b}`;
            return true;
          }
          const result = await tx`insert into ${friends}(a,b) select ${a},${b}
      where not exists(select 1 from ${tx(`${schema}.blocks`)} where
        (actor=${a} and target=${b}) or (actor=${b} and target=${a}))
      on conflict do nothing`;
          return result.count === 1;
        },
        false
      ),
    initial,
    invisible.map((row) => row.id)
  );
}
