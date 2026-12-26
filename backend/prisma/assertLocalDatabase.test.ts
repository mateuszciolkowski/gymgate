import { describe, expect, it } from "vitest";
import { assertLocalDatabase } from "./assertLocalDatabase.js";

describe("assertLocalDatabase", () => {
  it.each(["postgresql://u:p@localhost:5433/db", "postgresql://u:p@127.0.0.1:5432/db", "postgresql://u:p@postgres:5432/db"])("allows %s", (url) => {
    expect(() => assertLocalDatabase({ DATABASE_URL: url })).not.toThrow();
  });

  it.each(["postgresql://u:p@db.example.com:5432/db", "postgresql://u:p@203.0.113.7/db", "", undefined])("refuses %s", (url) => {
    expect(() => assertLocalDatabase({ DATABASE_URL: url })).toThrow(/Seed refused/);
  });

  it("checks the address DB_ENV=local really uses", () => {
    expect(() => assertLocalDatabase({ DB_ENV: "local", DATABASE_URL: "postgresql://u@db.example.com/db", DATABASE_URL_LOCAL: "postgresql://u@localhost/db" })).not.toThrow();
    expect(() => assertLocalDatabase({ DB_ENV: "local", DATABASE_URL_LOCAL: "postgresql://u@db.example.com/db" })).toThrow();
  });
});
