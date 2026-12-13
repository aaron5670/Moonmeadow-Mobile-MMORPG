import assert from "node:assert/strict";
import { test } from "node:test";
import { defaults } from "../src/character.ts";
import { previewAccounts, previewMode } from "../src/preview.ts";

const host = "127.0.0.1";

test("only local development without a database defaults to memory", () => {
  assert.equal(previewMode({}, host, true), "dev");
  assert.equal(previewMode({}, host, false), undefined);
  assert.equal(previewMode({}, "0.0.0.0", true), undefined);
  assert.equal(previewMode({ NODE_ENV: "production" }, host, true), undefined);
  for (const url of ["postgresql://db.example.invalid/game", "invalid"]) {
    assert.equal(previewMode({ DATABASE_URL: url }, host, true), undefined);
  }
  const harness = { NODE_ENV: "test", MOONFALL_TEST_MODE: "memory" };
  assert.equal(previewMode(harness, host, false), "test");
  assert.equal(previewMode(harness, "0.0.0.0", false), undefined);
});

test("development accepts Vite origins and keeps preview guests separate from saves", async () => {
  const auth = previewAccounts("dev");
  const headers = new Headers({ origin: "http://localhost:5173" });
  assert.equal(
    auth.trusted(new Headers({ origin: "http://127.0.0.1:5173" })),
    true
  );
  assert.equal(
    auth.trusted(new Headers({ origin: "http://127.0.0.1:4179" })),
    false
  );
  assert.equal((await auth.start(headers, {})).status, 400);
  const look = { ...defaults(0), name: "Nova" };
  const joined = await auth.start(headers, { action: "guest", look });
  assert.equal(joined.status, 201);
  const cookie = joined.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  assert.ok(cookie.startsWith("moonfall_preview="));
  headers.set("cookie", cookie);
  assert.deepEqual((await auth.current(headers))?.look, look);
  assert.equal(await previewAccounts("dev").current(headers), undefined);
});
