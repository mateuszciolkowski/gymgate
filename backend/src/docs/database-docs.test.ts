// Database docs sync test: every table and column of the Prisma schema is documented in docs/database,
// in the English and in the Polish half, and nothing is documented that the schema no longer has.
// When it fails, update the doc (the `database-docs` skill has the format); never relax this test.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";

function docsDir(): string {
  for (let d = dirname(fileURLToPath(import.meta.url)); d !== dirname(d); d = dirname(d)) {
    if (existsSync(join(d, "docs/database"))) return join(d, "docs/database");
  }
  throw new Error("docs/database not found");
}

/** Column names listed as "- `name` — ..." under the given section heading, per language half. */
function documentedColumns(markdown: string): { en: string[]; pl: string[] } {
  const [en = "", pl = ""] = markdown.split("<!-- PL -->");
  const under = (text: string, heading: string) => {
    const section = text.split(new RegExp(`^## ${heading}$`, "m"))[1]?.split(/^## /m)[0] ?? "";
    return [...section.matchAll(/^- `([^`]+)` — /gm)].map((m) => m[1] as string).sort();
  };
  return { en: under(en, "Columns"), pl: under(pl, "Kolumny") };
}

const docs = docsDir();
const tables = Prisma.dmmf.datamodel.models.map((model) => ({
  name: model.dbName ?? model.name,
  columns: model.fields
    .filter((field) => field.kind !== "object")
    .map((field) => field.dbName ?? field.name)
    .sort(),
}));

describe("docs/database matches the Prisma schema", () => {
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
      expect(en, `${table.name} in the English index`).toContain(`(${table.name}.md)`);
      expect(pl, `${table.name} in the Polish index`).toContain(`(${table.name}.md)`);
    }
  });

  it.each(tables)("documents every column of $name, in English and in Polish", ({ name, columns }) => {
    const documented = documentedColumns(readFileSync(join(docs, `${name}.md`), "utf8"));
    expect(documented.en).toEqual(columns);
    expect(documented.pl).toEqual(columns);
  });
});
