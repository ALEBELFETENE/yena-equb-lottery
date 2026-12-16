export function assertTestDatabaseUrl(databaseUrl: string | undefined): void {
  let url: URL;
  try {
    if (!databaseUrl) throw new Error();
    url = new URL(databaseUrl);
  } catch {
    throw new Error("DATABASE_URL must point to a dedicated test database");
  }

  const databaseName = decodeURIComponent(url.pathname.slice(1));
  const isPostgres = url.protocol === "postgresql:" || url.protocol === "postgres:";
  const isTestDatabase = databaseName.split(/[_-]/).some((part) => part.toLowerCase() === "test");

  if (!isPostgres || !isTestDatabase) {
    throw new Error("Database-backed tests require a PostgreSQL database with 'test' in its name");
  }
}
