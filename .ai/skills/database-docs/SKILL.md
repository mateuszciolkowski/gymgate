---
name: database-docs
description: Use when changing the database schema - adding, renaming or removing a table, column, constraint or index, editing ORM models or writing a migration - or when the database doc sync test fails or a guard asks for docs/database.
---

# Database docs

`docs/database/` explains what the schema cannot: why a table exists, what a column really means, which rules hold across rows. A schema change and its doc change land **in the same commit**. Never ask the user whether to update the docs; never push.

Where things are: `docs/database/README.md` (index of tables), one `docs/database/<table>.md` per table, the guard rule for the model/migration files in `.ai/guards.txt` (`<models glob> -> docs/database`), and the sync test named in `docs/database/README.md`. How the sync test reads tables and columns depends on the ORM; follow the existing test, do not rewrite it.

## Doc per table

```markdown
# <table>

Purpose: what one row is, and who creates it.

## Columns

- `<column>` — meaning, unit, allowed values, default; when NULL means something, say what.

## Invariants

- Rules across columns or rows, and where each is enforced (constraint, index, application code).
```

List every column (the sync test checks names). "Non-obvious" decides how much you write, not whether a column appears: `id — primary key.` is enough for the obvious ones.

## Steps

1. Change the model / migration.
2. Update the doc in the same change:
   - **new column**: add it under `## Columns`; any limit, range or rule it carries (max 2, unique per member, set only when ...) also goes under `## Invariants`, with where it is enforced (or "not enforced yet").
   - **new table**: create `docs/database/<table>.md` from the shape above and add a row to the index in `docs/database/README.md`.
   - **renamed / removed**: rename or delete the entry, the file and the index row; fix invariants that mention it.
3. Run the sync test (and `make check` if it exists). Fix the doc until it passes; never weaken the test or the guard.
4. Commit model, migration and docs together.

## Red flags: stop

- Committing a schema change without touching `docs/database/`.
- A rule from the request (limits, uniqueness, "only when ...") that appears in code or in the request but not under `## Invariants`.
- A new table doc that is not in the `docs/database/README.md` index.
