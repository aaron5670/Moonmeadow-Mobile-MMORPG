import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:net";
import { test } from "node:test";
import { database } from "../src/database.ts";

test("rejects a database URL with the wrong scheme", () => {
  assert.throws(() => database("https://localhost/postgres"), {
    message: "DATABASE_URL must be a PostgreSQL connection URL",
  });
});

test("fails the database check when the forwarded port drops the connection", async () => {
  const server = createServer((socket) => socket.destroy());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const sql = database(
      `postgresql://test:test@127.0.0.1:${address.port}/postgres`
    );
    try {
      await assert.rejects(async () => {
        await sql`select 1`;
      });
    } finally {
      await sql.end();
    }
  } finally {
    server.close();
  }
});
