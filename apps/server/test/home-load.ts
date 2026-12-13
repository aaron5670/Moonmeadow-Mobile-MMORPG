import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { DirectoryQuery } from "@rpg/protocol";
import type { TransactionSql } from "postgres";
import postgres from "postgres";
import { z } from "zod";
import { defaults } from "../src/character.ts";
import { newGarden } from "../src/farm.ts";
import type { HomeStore } from "../src/home-storage.ts";
import { initialize, storage } from "../src/storage.ts";

// Zero occupied rooms. This measures storage reads including parsing over a single
// connection, independently of matchmaking, client networking or room ticks.
const { MOONFALL_TEST_DATABASE: url } = process.env;
if (!url) {
  throw new Error("Set MOONFALL_TEST_DATABASE to an isolated test database.");
}
const schema = `test_${randomUUID().replaceAll("-", "")}`;
const viewer = randomUUID();
const queries: { query: string; parameters: unknown[] }[] = [];
let capture = false;
const sql = postgres(url, {
  max: 1,
  onnotice: () => undefined,
  debug(_connection, query, parameters: unknown[]) {
    if (capture) {
      queries.push({ query, parameters });
    }
  },
});

async function measure(
  tx: TransactionSql,
  homes: HomeStore,
  query: DirectoryQuery
) {
  queries.length = 0;
  capture = true;
  await homes.list(viewer, query);
  capture = false;
  const [read] = queries;
  assert.ok(read);
  assert.ok(read.query.startsWith("select "));
  // Replay only the server's own captured SELECT with its original bound values.
  const parameters = z
    .array(z.union([z.number(), z.string()]))
    .parse(read.parameters);
  const plan = await tx.unsafe(
    `explain (analyze,buffers) ${read.query}`,
    parameters
  );
  const scans = z
    .array(z.object({ "QUERY PLAN": z.string() }))
    .parse(plan)
    .map((row) => row["QUERY PLAN"])
    .filter((line) => line.includes(" Scan "))
    .map((line) => line.trim().split("  (")[0]);
  const times: number[] = [];
  for (let i = 0; i < 110; i += 1) {
    const start = performance.now();
    // biome-ignore lint/performance/noAwaitInLoops: Measure one sequential read at a time after ten warmups.
    await homes.list(viewer, query);
    if (i >= 10) {
      times.push(performance.now() - start);
    }
  }
  times.sort((a, b) => a - b);
  process.stdout.write(
    `${query.name ? "search" : query.mode} p95 ${times[94]?.toFixed(3)} ms p99 ${times[98]?.toFixed(3)} ms\n${scans.join("\n")}\n`
  );
}

async function sample(tx: TransactionSql, first: number, last: number) {
  const guests = tx(`${schema}.guests`);
  const homes = tx(`${schema}.homes`);
  await tx`insert into ${guests}(session_hash,world_id,look,name_key,expires_at)
    select i::text,'maanweide',${tx.json({ ...defaults(0) })}::jsonb||jsonb_build_object('name','Fern'||i),
      'fern'||i,now()+interval '1 day' from generate_series(${first}::int,${last}::int) i`;
  await tx`insert into ${homes}(owner,world_id,garden)
    select id,world_id,${tx.json(newGarden("Fern"))} from ${guests} where session_hash::int>=${first}`;
  await tx`analyze ${guests}`;
  await tx`analyze ${homes}`;
  await storage(tx, schema);
  queries.length = 0;
  capture = true;
  const store = await storage(tx, schema);
  capture = false;
  global.gc?.();
  assert.ok(queries.every(({ query }) => !query.includes("homes")));
  process.stdout.write(
    `\n${last} saved homes, ${queries.length} startup queries, 0 home reads, ${(process.memoryUsage().heapUsed / 2 ** 20).toFixed(2)} MiB Node heap\n`
  );
  await measure(tx, store.homes, { action: "list", mode: "browse" });
  await measure(tx, store.homes, { action: "list", mode: "walk" });
  await measure(tx, store.homes, { action: "list", mode: "random" });
  await measure(tx, store.homes, {
    action: "list",
    mode: "browse",
    name: "Fern12",
  });
}

const rollback = new Error("Rollback isolated benchmark");
try {
  await sql.begin(async (tx) => {
    await initialize(tx, schema);
    await sample(tx, 1, 13);
    await sample(tx, 14, 10_000);
    await sample(tx, 10_001, 100_000);
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) {
    throw error;
  }
} finally {
  await sql.end();
}
