import { z } from "zod";
import { database } from "./database.ts";
import { previewAccounts, previewMode } from "./preview.ts";
import { runtime } from "./runtime.ts";
import { createGameServer } from "./server.ts";
import { initialize, storage } from "./storage.ts";

const { DATABASE_URL, APP_ORIGIN, NODE_ENV } = process.env;
const config = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65_535).default(2567),
    HOST: z.string().min(1).default("127.0.0.1"),
  })
  .parse(process.env);

async function start() {
  const preview = previewMode(
    process.env,
    config.HOST,
    process.argv.includes("--dev")
  );
  if (preview) {
    await createGameServer(undefined, previewAccounts(preview)).listen(
      config.PORT,
      config.HOST
    );
    process.stdout.write("In-memory preview. Progress resets on restart.\n");
    return;
  }
  if (!DATABASE_URL) {
    throw new Error("Missing DATABASE_URL");
  }
  if (
    NODE_ENV === "production" &&
    (!APP_ORIGIN?.startsWith("https://") ||
      new URL(APP_ORIGIN).origin !== APP_ORIGIN)
  ) {
    throw new Error("Missing HTTPS APP_ORIGIN");
  }
  const sql = database(DATABASE_URL);
  try {
    await sql.begin((tx) => initialize(tx));
    const data = await storage(sql);
    const server = createGameServer(runtime(data, APP_ORIGIN));
    server.onShutdown(() => sql.end({ timeout: 5 }));
    await server.listen(config.PORT, config.HOST);
    process.stdout.write("PostgreSQL world loaded\n");
  } catch {
    await sql.end({ timeout: 2 });
    // biome-ignore lint/style/useErrorCause: Database errors may include credentials.
    throw new Error("Game startup failed");
  }
}
try {
  await start();
  process.stdout.write(`Listening on ${config.HOST}:${config.PORT}\n`);
} catch {
  process.stderr.write(
    "Cannot start game. Check PostgreSQL, tunnel, origin, world version and port.\n"
  );
  process.exitCode = 1;
}
