// Database docs sync test: every table and column of the local SQLite schema is documented in
// docs/database/mobile, in the English and in the Polish half, and nothing is documented that the schema
// no longer has. When it fails, update the doc (the `database-docs` skill has the format); never relax this test.
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { is } from "drizzle-orm";
import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core";

import * as schema from "./schema";

const docs = join(__dirname, "../../../docs/database/mobile");

/** Column names listed as "- `name` — ..." under the given section heading, per language half. */
function documentedColumns(markdown: string): { en: string[]; pl: string[] } {
  const [en = "", pl = ""] = markdown.split("<!-- PL -->");
  const under = (text: string, heading: string) => {
    const section = text.split(new RegExp(`^## ${heading}$`, "m"))[1]?.split(/^## /m)[0] ?? "";
    return [...section.matchAll(/^- `([^`]+)` — /gm)].map((m) => m[1]).sort();
  };
  return { en: under(en, "Columns"), pl: under(pl, "Kolumny") };
}

const tables = (Object.values(schema) as unknown[])
  .filter((value): value is SQLiteTable => is(value, SQLiteTable))
  .map((table) => {
    const config = getTableConfig(table);
    return { name: config.name, columns: config.columns.map((column) => column.name).sort() };
  });

describe("docs/database/mobile matches the local schema", () => {
  it("has one doc per table and no doc for a table that is gone", () => {
    const documented = readdirSync(docs)
      .filter((file) => file.endsWith(".md") && file !== "README.md")
      .map((file) => file.slice(0, -3))
      .sort();
    expect(documented).toEqual(tables.map((table) => table.name).sort());
  });

  it("lists every table in both halves of the index", () => {
    const [en = "", pl = ""] = readFileSync(join(docs, "README.md"), "utf8").split("<!-- PL -->");
    for (const table of tables) {
      expect(en).toContain(`(${table.name}.md)`);
      expect(pl).toContain(`(${table.name}.md)`);
    }
  });

  it.each(tables)("documents every column of $name, in English and in Polish", ({ name, columns }) => {
    const documented = documentedColumns(readFileSync(join(docs, `${name}.md`), "utf8"));
    expect(documented.en).toEqual(columns);
    expect(documented.pl).toEqual(columns);
  });
});
