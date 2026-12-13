import postgres from "postgres";

export function database(databaseUrl: string) {
  const url = URL.parse(databaseUrl);
  if (
    !url?.hostname ||
    (url.protocol !== "postgres:" && url.protocol !== "postgresql:")
  ) {
    throw new Error("DATABASE_URL must be a PostgreSQL connection URL");
  }

  return postgres(databaseUrl, {
    max: 5,
    connect_timeout: 5,
    idle_timeout: 30,
    onnotice: () => undefined,
    connection: { statement_timeout: 5000 },
  });
}
