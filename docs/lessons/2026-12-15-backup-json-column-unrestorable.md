---
paths: [backend/scripts/backup-db-sql.ts, backend/scripts/sqlValue.ts, backend/prisma/schema.prisma, .claude/hooks/backup-guard.sh]
owner: "@mateuszciolkowski"
date: 2026-12-15
---

# A new Json column made every SQL backup unrestorable while the hook reported success

## Symptom

The review of dev before the merge into main found that `shared_backup_*.sql` files written after `users.weeklyGoals` was added would fail to restore: `invalid input syntax for type json` on the first user with a weekly goal, and the single `BEGIN…COMMIT` rolled back every table. `backup-guard` still reported "backup made", because it only checks that the file is not empty.

## Root cause

The backup reads rows with raw `SELECT *` and writes each value through `escapeSqlValue`. Every JS array went through the Postgres-array branch (`String(item)`), so a Json array of objects came out as `'{"[object Object]"}'`. Only `workout_plan_versions.exercises` was stringified by hand; the new Json column was not.

## Fix

`escapeSqlValue` lives in `backend/scripts/sqlValue.ts` with a test: arrays of objects and plain objects are written as JSON text. Both Json columns are also stringified explicitly, so an empty array stays `'[]'` and does not turn into `'{}'`. The fixed backup was restored into a clean schema from the migrations to prove it.

## How to detect next time

When a migration adds a `Json` column, add it to the explicit `json(...)` mapping in `backup-db-sql.ts`. When it adds a table, add the table to the dump before every table that references it: it happened again with `gym_machines` (#304), whose rows `workout_items.gymMachineId` points at. A backup is proven only by a restore: apply the migrations to a throwaway Postgres and load the file with `psql -v ON_ERROR_STOP=1`.

---

<!-- PL -->

# Nowa kolumna Json sprawiła, że żadnego backupu SQL nie dało się odtworzyć, a hook zgłaszał sukces

## Objaw

Przegląd dev przed mergem do main wykazał, że pliki `shared_backup_*.sql` zapisane po dodaniu `users.weeklyGoals` nie dają się odtworzyć: `invalid input syntax for type json` na pierwszym użytkowniku z celem tygodniowym, a jedna transakcja `BEGIN…COMMIT` wycofywała wszystkie tabele. `backup-guard` dalej zgłaszał „backup made”, bo sprawdza tylko, czy plik nie jest pusty.

## Przyczyna

Backup czyta wiersze surowym `SELECT *` i zapisuje każdą wartość przez `escapeSqlValue`. Każda tablica JS szła gałęzią tablic Postgresa (`String(item)`), więc tablica obiektów z kolumny Json wychodziła jako `'{"[object Object]"}'`. Ręcznie zamieniane na tekst było tylko `workout_plan_versions.exercises`; nowa kolumna Json nie.

## Poprawka

`escapeSqlValue` jest w `backend/scripts/sqlValue.ts` z testem: tablice obiektów i zwykłe obiekty są zapisywane jako tekst JSON. Obie kolumny Json są też zamieniane jawnie, więc pusta tablica zostaje `'[]'` i nie zmienia się w `'{}'`. Poprawiony backup odtworzono w czystym schemacie z migracji, żeby to potwierdzić.

## Jak wykryć następnym razem

Gdy migracja dodaje kolumnę `Json`, dopisz ją do jawnego mapowania `json(...)` w `backup-db-sql.ts`. Gdy dodaje tabelę, dopisz ją do zrzutu przed każdą tabelą, która na nią wskazuje: zdarzyło się to ponownie z `gym_machines` (#304), na którą wskazuje `workout_items.gymMachineId`. Backup jest potwierdzony dopiero przez odtworzenie: zastosuj migracje na jednorazowym Postgresie i wczytaj plik przez `psql -v ON_ERROR_STOP=1`.
