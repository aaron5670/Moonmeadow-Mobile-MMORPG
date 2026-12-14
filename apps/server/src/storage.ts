import { randomUUID } from "node:crypto";
import type { Appearance, Chest, Journal, Profile } from "@rpg/protocol";
import {
  appearance,
  blankJournal,
  COLUMNS,
  ELITE_XP,
  firstJournal,
  journal,
  profile,
  ROWS,
  SLIME_XP,
  starter,
} from "@rpg/protocol";
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";
import { chronicleStore, initializeChronicle } from "./chronicle.ts";
import { crossingStore, initializeCrossing } from "./crossing.ts";
import { harvestStorage, initializeHarvest } from "./harvest-storage.ts";
import { homeStorage } from "./home-storage.ts";
import { generate, worldSeed } from "./terrain.ts";
import { workshopStorage } from "./workshop.ts";

const size = COLUMNS * ROWS;
const map = z.object({
  version: z.literal(1),
  tiles: z
    .string()
    .length(size)
    .regex(/^[0-79c]+$/u),
  props: z
    .string()
    .length(size)
    .regex(/^[.TPLRFMGB]+$/u),
  lights: z.int().min(0).max(3),
  revision: z.int().nonnegative(),
});
const record = z.object({
  id: z.uuid(),
  look: appearance,
  profile: profile.nullable(),
  journal: journal.nullable(),
  x: z.number().nullable(),
  y: z.number().nullable(),
});

export interface Point {
  x: number;
  y: number;
}

export async function initialize(sql: TransactionSql, schema = "moonfall") {
  const worlds = sql(`${schema}.worlds`);
  const guests = sql(`${schema}.guests`);
  await sql`select pg_advisory_xact_lock(740835001)`;
  await sql`create schema if not exists ${sql(schema)}`;
  // Never regenerate an existing world from a changed environment.
  await sql`create table if not exists ${worlds} (
 id text primary key, seed text not null, version integer not null,
 tiles text not null, props text not null, lights smallint not null default 3 check(lights between 0 and 3),
 revision integer not null default 0, updated_at timestamptz not null default now())`;
  await sql`create table if not exists ${guests} (
 id uuid primary key default gen_random_uuid(),
 session_hash text unique not null, expires_at timestamptz not null,
 writer uuid, world_id text not null references ${worlds}(id),
 profile jsonb, journal jsonb, password_hash text,
 look jsonb not null, name_key text unique not null, x double precision, y double precision,
 updated_at timestamptz not null default now())`;
  await sql`alter table ${guests} add column if not exists recovery_hash text`;
  await initializeHarvest(sql, schema);
  await initializeCrossing(sql, schema);
  await initializeChronicle(sql, schema);
  await sql`create table if not exists ${sql(`${schema}.rewards`)} (
    token uuid primary key, guest_id uuid not null references ${guests}(id), xp integer not null check(xp>0))`;
  await sql`create index if not exists rewards_guest on ${sql(`${schema}.rewards`)}(guest_id)`;
  await sql`create table if not exists ${sql(`${schema}.buildings`)} (
    node integer primary key, owner uuid not null references ${guests}(id), item text not null)`;
  const homes = sql(`${schema}.homes`);
  await sql`create table if not exists ${homes}(
    id uuid primary key default gen_random_uuid(),
    owner uuid unique not null references ${guests}(id),
    world_id text not null references ${sql(`${schema}.worlds`)}(id),
    visibility text not null default 'public' check(visibility in ('public','private')),
    motif text not null default 'pumpkin' check(motif in ('pumpkin','cherry','spire')),
    access_revision integer not null default 1 check(access_revision>0),
    revision integer not null default 1 check(revision>0),
    layout integer not null default 1 check(layout=1), garden jsonb not null)`;
  await sql`create index if not exists homes_public on ${homes}(world_id,id)
    include(owner,motif) where visibility='public'`;
  await sql`create table if not exists ${sql(`${schema}.favorites`)}(
    guest_id uuid references ${guests}(id), home_id uuid references ${homes}(id), primary key(guest_id,home_id))`;
  await sql`create index if not exists favorites_home on ${sql(`${schema}.favorites`)}(home_id)`;
  await sql`create table if not exists ${sql(`${schema}.blocks`)}(
    actor uuid references ${guests}(id) on delete cascade, target uuid references ${guests}(id) on delete cascade,
    primary key(actor,target), check(actor<>target))`;
  await sql`create table if not exists ${sql(`${schema}.friends`)}(
    a uuid references ${guests}(id) on delete cascade, b uuid references ${guests}(id) on delete cascade,
    primary key(a,b), check(a<b))`;
  await sql`create table if not exists ${sql(`${schema}.hidden_presence`)}(
    id uuid primary key references ${guests}(id) on delete cascade)`;
  const existing = await sql`select 1 from ${worlds} where id='maanweide'`;
  if (existing.length) {
    return;
  }
  const level = generate(worldSeed);
  await sql`insert into ${worlds}(id,seed,version,tiles,props)
 values('maanweide',${worldSeed},1,${level.tiles},${level.props}) on conflict(id) do nothing`;
}

export async function storage(sql: Sql | TransactionSql, schema = "moonfall") {
  const worlds = sql(`${schema}.worlds`);
  const guests = sql(`${schema}.guests`);
  const [world] =
    await sql`select version,tiles,props,lights,revision from ${worlds} where id='maanweide'`;
  const level = map.parse(world);
  const rewards = sql(`${schema}.rewards`);
  const gathering = harvestStorage(sql, schema);
  return {
    level,
    crossing: await crossingStore(sql, schema),
    chronicle: await chronicleStore(sql, schema),
    homes: await homeStorage(sql, schema),
    workshop: await workshopStorage(sql, schema),
    gathering,
    activeHarvests: await gathering.activeHarvests(Date.now()),
    async saveJournal(
      id: string,
      writer: string,
      before: Journal,
      next: Journal,
      xp: number
    ) {
      const rows = await sql`with changed as (
        update ${guests} set journal=${sql.json({ ...next })}
        where id=${id} and writer=${writer} and expires_at>clock_timestamp()
        and coalesce(journal,${sql.json({ ...blankJournal() })}::jsonb)=${sql.json({ ...before })}::jsonb
        returning id
      ), earned as (
        insert into ${rewards}(token,guest_id,xp)
        select ${randomUUID()},id,${xp}::int from changed where ${xp}::int>0
      ) select id from changed`;
      return rows.length === 1;
    },
    async saveProfile(id: string, writer: string, next: Profile) {
      const rows =
        await sql`update ${guests} set profile=${sql.json({ ...next })} where id=${id} and writer=${writer} and expires_at>clock_timestamp() returning id`;
      return rows.length === 1;
    },
    async treasure(id: string, writer: string, chest: Chest) {
      const rows = await sql`with earned as (
        insert into ${sql(`${schema}.inventory`)}(guest_id,item,quantity)
        select id,${chest.item},1 from ${guests} where id=${id} and writer=${writer}
        and expires_at>clock_timestamp() for update on conflict(guest_id,item) do nothing returning guest_id
      )
      insert into ${rewards}(token,guest_id,xp)
      select ${randomUUID()},guest_id,${chest.xp} from earned returning token`;
      return rows.length === 1;
    },
    async reward(id: string, writer: string, token: string, elite = false) {
      const [row] = await sql`with claim as (
        insert into ${rewards}(token,guest_id,xp)
        select ${token},id,${elite ? ELITE_XP : SLIME_XP} from ${guests} where id=${id} and writer=${writer}
        and expires_at>clock_timestamp() for update on conflict(token) do nothing returning guest_id
      )
      insert into ${sql(`${schema}.inventory`)} as stacks(guest_id,item,quantity)
      select guest_id,${elite ? "core" : "crystal"},1 from claim
      on conflict(guest_id,item) do update set quantity=stacks.quantity+1 returning quantity`;
      return (
        row && z.object({ quantity: z.int().positive() }).parse(row).quantity
      );
    },
    async issue(hash: string, look: Appearance, password: string | null) {
      const result =
        await sql`insert into ${guests}(session_hash,expires_at,world_id,look,name_key,password_hash,journal)
      values(${hash},now()+interval '90 days','maanweide',${sql.json({ ...look })},${look.name.toLowerCase()},${password},${sql.json({ ...firstJournal() })})
      on conflict(name_key) do nothing returning id`;
      return result.length === 1;
    },
    async session(hash: string) {
      const [row] =
        await sql`select id,look,password_hash is not null as registered from ${guests} where session_hash=${hash} and expires_at>clock_timestamp()`;
      return row
        ? z
            .object({ id: z.uuid(), look: appearance, registered: z.boolean() })
            .parse(row)
        : undefined;
    },
    async credentials(name: string) {
      const [row] =
        await sql`select id,look,password_hash as password from ${guests} where name_key=${name} and password_hash is not null`;
      return row
        ? z
            .object({ id: z.uuid(), look: appearance, password: z.string() })
            .parse(row)
        : undefined;
    },
    async setRecovery(
      previous: string,
      expected: string,
      verifier: string | null
    ) {
      const rows = await sql`update ${guests} set recovery_hash=${verifier}
 where session_hash=${previous} and password_hash=${expected} and expires_at>clock_timestamp()`;
      return rows.count === 1;
    },
    async recover(name: string, verifier: string, password: string) {
      const [row] =
        await sql`update ${guests} set recovery_hash=null,password_hash=${password},writer=null,expires_at=clock_timestamp(),session_hash=${randomUUID()}
 where name_key=${name} and recovery_hash=${verifier} and password_hash is not null returning id`;
      return row ? z.object({ id: z.uuid() }).parse(row).id : undefined;
    },
    async rotate(id: string, hash: string, expected: string) {
      const rows =
        await sql`update ${guests} set session_hash=${hash},expires_at=now()+interval '90 days',writer=null where id=${id} and password_hash=${expected} returning id`;
      return rows.length === 1;
    },
    async upgrade(previous: string, hash: string, password: string) {
      const rows =
        await sql`update ${guests} set password_hash=${password},session_hash=${hash},expires_at=now()+interval '90 days' where session_hash=${previous} and password_hash is null and expires_at>clock_timestamp() returning id`;
      return rows.length === 1;
    },
    async logout(hash: string) {
      await sql`update ${guests} set writer=null,expires_at=now() where session_hash=${hash} and password_hash is not null`;
    },
    async claim(id: string) {
      const writer: string = randomUUID();
      const [row] = await sql`update ${guests} set writer=${writer}
 where id=${id} and expires_at>clock_timestamp() returning id,look,x,y,profile,journal`;
      const data = record.parse(row);
      const [earned] =
        await sql`select coalesce(sum(xp),0)::int as xp from ${rewards} where guest_id=${id}`;
      return {
        id,
        writer,
        xp: z.object({ xp: z.int().nonnegative() }).parse(earned).xp,
        inventory: await gathering.inventory(id),
        journal: data.journal ?? blankJournal(),
        profile: data.profile ?? starter,
        look: data.look,
        position:
          data.x === null || data.y === null
            ? undefined
            : { x: data.x, y: data.y },
      };
    },
    async valid(id: string, writer: string) {
      const rows =
        await sql`select 1 from ${guests} where id=${id} and writer=${writer} and expires_at>clock_timestamp()`;
      return rows.length === 1;
    },
    async checkpoint(id: string, writer: string, point: Point) {
      const rows =
        await sql`update ${guests} set x=${point.x},y=${point.y},updated_at=clock_timestamp()
 where id=${id} and writer=${writer} and expires_at>clock_timestamp()`;
      return rows.count === 1;
    },
    async switchLamp(
      id: string,
      writer: string,
      bit: number,
      revision: number
    ) {
      const [row] =
        await sql`update ${worlds} set lights=lights # ${bit}::int,revision=revision+1,updated_at=clock_timestamp()
 where id='maanweide' and revision=${revision} and exists(
 select 1 from ${guests} where id=${id} and writer=${writer} and expires_at>clock_timestamp())
 returning lights,revision`;
      if (!row) {
        return false;
      }
      const update = map.pick({ lights: true, revision: true }).parse(row);
      if (update.revision > level.revision) {
        Object.assign(level, update);
      }
      return true;
    },
  };
}
export type Store = Awaited<ReturnType<typeof storage>>;
