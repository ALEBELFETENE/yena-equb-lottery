import { describe, expect, it } from "@jest/globals";
import { assertTestDatabaseUrl } from "./test-database";

describe("test database safety", () => {
  it.each([
    "postgresql://postgres:postgres@localhost:5432/raffle_test",
    "postgres://postgres:postgres@postgres:5432/ci-test-db",
  ])("accepts a PostgreSQL database explicitly named for tests", (databaseUrl: string) => {
    expect(() => assertTestDatabaseUrl(databaseUrl)).not.toThrow();
  });

  it.each([
    undefined,
    "not-a-url",
    "postgresql://user:secret@prod.example.com:5432/raffle",
    "mysql://user:secret@localhost:3306/raffle_test",
    "postgresql://user:secret@localhost:5432/production",
    "postgresql://user:secret@localhost:5432/mytestingraffle",
  ])("rejects an unsafe or ambiguous database URL", (databaseUrl: string | undefined) => {
    expect(() => assertTestDatabaseUrl(databaseUrl)).toThrow();
  });
});
