# workout_plans

Purpose: One row is one workout plan: a named, ordered list of exercises. Built-in plans come from the seed (one plan per series, older versions in `workout_plan_versions`); user plans from the plan API or from sync push.

## Columns

- `id` — primary key (UUID).
- `name` — plan name.
- `shortName` — optional short label; only older app builds show it (ADR 178).
- `creatorUserId` — owner (`users.id`); NULL means a built-in plan.
- `isPublic` — true when other users can see and use the plan; default false.
- `currentVersion` — the version the plan is on now, starting at 1; raised only by "Utwórz nową wersję" (ADR 046); default 1.
- `audience` — who a built-in plan is for: enum `PlanAudience` (`MALE`, `FEMALE`, `UNISEX`); NULL on own plans and read as `UNISEX` (ADR 058). Set by migration `20261220120000_add_plan_audience` (by name: "Mężczyzna" → MALE, "Kobieta" → FEMALE, the rest UNISEX) and by the seed; the API does not write it.
- `programId` — plan with days (ADR 065): rows sharing it are the days of one plan; NULL means a one-day plan. Indexed. Built-in FBW plans get `md5('gymgate-builtin-program:' || <prefix>)` read as a UUID (migration `20261220150000_add_plan_days` and the seed use the same rule).
- `programName` — the name of the plan the day belongs to ("FBW Kobieta"); NULL on a one-day plan.
- `dayName` — the day's own name ("Trening A"); NULL on a one-day plan.
- `dayOrder` — 0-based order of the day in its plan; NULL on a one-day plan.
- `dayOptional` — an extra day (ADR 070): outside the rotation, never recommended on Start; default false.
- `outsideGoal` — not used since ADR 130 (every workout counts towards the week); it came with ADR 125 and stays so that nothing is dropped; default false.
- `createdAt` — when the row was created.
- `updatedAt` — when the row was last changed; set by Prisma.

## Invariants

- `creatorUserId` with `name` is unique: one user cannot have two plans with the same name (unique index).
- A public plan may contain only global exercises (`exercises.creatorUserId` NULL or `"1"`): application code, the API answers 400 with the offending names.
- Deleting a plan deletes its rows in `workout_plan_items`, `workout_plan_versions` and `user_favorite_plans`; workouts stay, with `workouts.workoutPlanId` set to NULL.
- A normal edit rewrites the `workout_plan_versions` row of `currentVersion` (created when missing); only a new version adds a row and raises `currentVersion`: application code (ADR 046).
- Every insert, update and delete is written to `sync_changes` by a trigger.
- A plan with days is several rows with one `programId`; each row stays a full plan (own items, versions, workouts) and is named "<programName> - <dayName>", so app builds that do not know the day fields show every day as its own plan (ADR 065). The migration groups only the built-in "FBW Mężczyzna/Kobieta - Trening A/B/C"; own plans are grouped in the app.
- A built-in series is ONE plan ("FBW Mężczyzna - Trening A"); its earlier versions are rows of `workout_plan_versions`, not plans named "… - v1" (migration `20261218120000_merge_builtin_plan_versions`, #338).
- A ready plan comes in variants, each an own plan named "<plan> <n> dni" with its own `programId` (ADR 113). Migration `20261227150000_add_builtin_plan_variants` (ADR 115) adds the missing ones and renames "Pośladki i całe ciało Kobieta" to "Dół Kobieta"; its `programId` is still the `md5` of the old name. It changes no table and no user's plan, skips a plan that exists or lacks an exercise, and its header holds the undo.

## Migration merge_builtin_plan_versions: backup and undo

The migration merged the built-in plans named `<series> - vN` into one plan per series (details in its header). Before changing anything it copied the affected rows into plain tables the app never reads (not in `schema.prisma`; `prisma migrate diff` lists them as extra): `_backup_338_workout_plans`, `_backup_338_workout_plan_items`, `_backup_338_workout_plan_versions`, `_backup_338_workout_refs` (workout id and its old `workoutPlanId`), `_backup_338_favorites`. They can be dropped once the result is accepted (`DROP TABLE _backup_338_*`). To undo, run in one transaction (favourites added or changed after the merge are replaced by the copies):

```sql
BEGIN;
DELETE FROM "workout_plan_versions" WHERE "planId" IN (SELECT id FROM "_backup_338_workout_plans");
INSERT INTO "workout_plans" SELECT * FROM "_backup_338_workout_plans" b
  WHERE NOT EXISTS (SELECT 1 FROM "workout_plans" p WHERE p.id = b.id);
UPDATE "workout_plans" p SET name = b.name FROM "_backup_338_workout_plans" b WHERE p.id = b.id;
INSERT INTO "workout_plan_items" SELECT * FROM "_backup_338_workout_plan_items" ON CONFLICT (id) DO NOTHING;
INSERT INTO "workout_plan_versions" SELECT * FROM "_backup_338_workout_plan_versions";
UPDATE "workouts" w SET "workoutPlanId" = r."workoutPlanId" FROM "_backup_338_workout_refs" r WHERE w.id = r.id;
DELETE FROM "user_favorite_plans" WHERE "planId" IN (SELECT id FROM "_backup_338_workout_plans");
INSERT INTO "user_favorite_plans" SELECT * FROM "_backup_338_favorites";
COMMIT;
```

Tested on a throwaway database: after the undo the five tables were identical to the state before the migration.

---

<!-- PL -->

# workout_plans

Cel: Jeden wiersz to jeden plan treningowy: nazwana, uporządkowana lista ćwiczeń. Plany wbudowane pochodzą z seeda (jeden plan na serię, starsze wersje w `workout_plan_versions`), a plany użytkowników z API planów albo z sync push.

## Kolumny

- `id` — klucz główny (UUID).
- `name` — nazwa planu.
- `shortName` — opcjonalna krótka etykieta; pokazują ją tylko starsze wersje apki (ADR 178).
- `creatorUserId` — właściciel (`users.id`); NULL oznacza plan wbudowany.
- `isPublic` — true, gdy inni użytkownicy widzą plan i mogą z niego korzystać; domyślnie false.
- `currentVersion` — wersja, na której plan jest teraz, od 1; podnosi ją tylko „Utwórz nową wersję” (ADR 046); domyślnie 1.
- `audience` — dla kogo jest plan wbudowany: enum `PlanAudience` (`MALE`, `FEMALE`, `UNISEX`); NULL przy planach własnych i czytane jako `UNISEX` (ADR 058). Ustawia je migracja `20261220120000_add_plan_audience` (po nazwie: „Mężczyzna” → MALE, „Kobieta” → FEMALE, reszta UNISEX) i seed; API go nie zapisuje.
- `programId` — plan z dniami (ADR 065): wiersze z tym samym identyfikatorem to dni jednego planu; NULL oznacza plan jednodniowy. Ma indeks. Wbudowane plany FBW dostają `md5('gymgate-builtin-program:' || <prefix>)` czytane jako UUID (migracja `20261220150000_add_plan_days` i seed stosują tę samą regułę).
- `programName` — nazwa planu, do którego należy dzień („FBW Kobieta”); NULL w planie jednodniowym.
- `dayName` — własna nazwa dnia („Trening A”); NULL w planie jednodniowym.
- `dayOrder` — kolejność dnia w planie, od 0; NULL w planie jednodniowym.
- `dayOptional` — dzień dodatkowy (ADR 070): poza kolejką, nigdy nie jest zalecany na Starcie; domyślnie false.
- `outsideGoal` — nieużywane od ADR 130 (każdy trening liczy się do tygodnia); przyszło z ADR 125 i zostaje, żeby niczego nie usuwać; domyślnie false.
- `createdAt` — kiedy wiersz został utworzony.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; ustawia Prisma.

## Niezmienniki

- `creatorUserId` razem z `name` jest unikalne: jeden użytkownik nie może mieć dwóch planów o tej samej nazwie (indeks unikalny).
- Plan publiczny może zawierać tylko ćwiczenia globalne (`exercises.creatorUserId` NULL albo `"1"`): kod aplikacji, API odpowiada 400 z nazwami niepasujących ćwiczeń.
- Usunięcie planu usuwa jego wiersze w `workout_plan_items`, `workout_plan_versions` i `user_favorite_plans`; treningi zostają, a `workouts.workoutPlanId` dostaje NULL.
- Zwykła edycja przepisuje wiersz `workout_plan_versions` o numerze `currentVersion` (tworzy go, gdy brak); tylko nowa wersja dopisuje wiersz i podnosi `currentVersion`: kod aplikacji (ADR 046).
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
- Plan z dniami to kilka wierszy z jednym `programId`; każdy wiersz zostaje pełnym planem (własne pozycje, wersje, treningi) i nazywa się „<programName> - <dayName>”, więc wersje aplikacji nieznające pól dni pokazują każdy dzień jako osobny plan (ADR 065). Migracja grupuje tylko wbudowane „FBW Mężczyzna/Kobieta - Trening A/B/C”; własne plany grupuje się w aplikacji.
- Wbudowana seria to JEDEN plan („FBW Mężczyzna - Trening A”); jej wcześniejsze wersje to wiersze `workout_plan_versions`, a nie plany „… - v1” (migracja `20261218120000_merge_builtin_plan_versions`, #338).
- Gotowy plan ma warianty, a każdy to osobny plan o nazwie „<plan> <n> dni” z własnym `programId` (ADR 113). Migracja `20261227150000_add_builtin_plan_variants` (ADR 115) dodaje brakujące i zmienia nazwę „Pośladki i całe ciało Kobieta” na „Dół Kobieta”; `programId` tego planu to nadal `md5` starej nazwy. Nie zmienia żadnej tabeli ani planu użytkownika, pomija plan, który już jest albo któremu brakuje ćwiczenia, a cofnięcie opisuje jej nagłówek.

## Migracja merge_builtin_plan_versions: kopia i cofnięcie

Migracja scaliła wbudowane plany o nazwach `<series> - vN` w jeden plan na serię (szczegóły w jej nagłówku). Zanim cokolwiek zmieniła, skopiowała dotknięte wiersze do zwykłych tabel, których aplikacja nie czyta (nie ma ich w `schema.prisma`; `prisma migrate diff` pokaże je jako nadmiarowe): `_backup_338_workout_plans`, `_backup_338_workout_plan_items`, `_backup_338_workout_plan_versions`, `_backup_338_workout_refs` (id treningu i jego dawne `workoutPlanId`), `_backup_338_favorites`. Po zaakceptowaniu wyniku można je usunąć (`DROP TABLE _backup_338_*`). Cofnięcie, w jednej transakcji (ulubione dodane lub zmienione po scaleniu są zastępowane kopiami):

```sql
BEGIN;
DELETE FROM "workout_plan_versions" WHERE "planId" IN (SELECT id FROM "_backup_338_workout_plans");
INSERT INTO "workout_plans" SELECT * FROM "_backup_338_workout_plans" b
  WHERE NOT EXISTS (SELECT 1 FROM "workout_plans" p WHERE p.id = b.id);
UPDATE "workout_plans" p SET name = b.name FROM "_backup_338_workout_plans" b WHERE p.id = b.id;
INSERT INTO "workout_plan_items" SELECT * FROM "_backup_338_workout_plan_items" ON CONFLICT (id) DO NOTHING;
INSERT INTO "workout_plan_versions" SELECT * FROM "_backup_338_workout_plan_versions";
UPDATE "workouts" w SET "workoutPlanId" = r."workoutPlanId" FROM "_backup_338_workout_refs" r WHERE w.id = r.id;
DELETE FROM "user_favorite_plans" WHERE "planId" IN (SELECT id FROM "_backup_338_workout_plans");
INSERT INTO "user_favorite_plans" SELECT * FROM "_backup_338_favorites";
COMMIT;
```

Sprawdzone na jednorazowej bazie: po cofnięciu pięć tabel było identycznych ze stanem sprzed migracji.
