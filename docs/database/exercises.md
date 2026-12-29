# exercises

Purpose: One row is one exercise: a global one from the built-in catalogue, or one a user created for themselves. Global rows come from the seed; user rows from the exercise API or from sync push.

## Columns

- `id` — primary key (UUID).
- `name` — display name, in Polish.
- `muscleGroups` — array of `MuscleGroup` values: the muscles the exercise trains.
- `primaryMuscleGroups` — subset of `muscleGroups` the exercise mainly trains (default empty array); the rest are secondary. The service keeps it non-empty; the migration set the first group for existing rows (ADR 017). Derived from `primaryMuscles` since ADR 029.
- `muscles` — detailed muscles (`MuscleGroup`, 32 values without `BACK`, `SHOULDERS`, `BICEPS`, `TRICEPS`, `FOREARMS` and `CALVES`, ADR 029, ADR 034; user rows may still hold `BICEPS` / `TRICEPS` / `FOREARMS` / `CALVES`, read as the muscles of that part); `muscleGroups` is derived from it for old builds. A write with legacy groups only fills it from them.
- `primaryMuscles` — subset of `muscles` the exercise mainly trains; `primaryMuscleGroups` is derived from it.
- `equipment` — `Equipment` (`FREE_WEIGHT`, `MACHINE`, `PLATE_LOADED`, `CABLE`, `BODYWEIGHT`) or NULL when not set. Built-in exercises got it from the data migration `fill_builtin_exercise_equipment` (#304) and from the seed, only where it was NULL; Smith machine, hack squat and leg press (suwnica) are `PLATE_LOADED`. `Glute bridge` stays NULL (ambiguous).
- `familyId` — optional text; exercises with the same value are versions of one movement on other equipment. Set by the admin as data.
- `compound` — boolean or NULL: multi-joint (`true`) or single-joint (`false`), sets the default rep range (ADR 030); NULL = derived from the muscles.
- `timed` — boolean, default false: measured in time instead of repetitions, unless the user chose otherwise in `users.timedExercises` (ADR 128). Set by the local seed or by hand with `scripts/backfill-timed-exercises.ts`.
- `description` — optional free text.
- `creatorUserId` — owner (`users.id`); NULL or the legacy id `"1"` means a global exercise, visible to everyone. An admin can clear it on a user's exercise, which makes it global with its history kept (ADR 122). A double can be merged into another exercise, which deletes its row (ADR 123, `exercise_merges`).
- `createdAt` — when the row was created.
- `updatedAt` — when the row was last changed; set by Prisma.

## Invariants

- Deleting the owner deletes their exercises (`onDelete: Cascade`).
- Deleting an exercise deletes its rows in `exercise_photos`, `workout_items`, `exercise_user_stats`, `exercise_pending_notes` and `workout_plan_items` (foreign keys).
- Indexes on `creatorUserId` and `familyId`.
- Every insert, update and delete is written to `sync_changes` by a trigger.
- Migration `fill_builtin_exercise_equipment` only sets `equipment` on global rows (`creatorUserId` NULL or `'1'`) where it is NULL; a value set by hand and every user exercise stay untouched. Before it, the ids that were NULL are copied to `_backup_304_equipment` (not in the Prisma schema, the app never reads it). Revert, then drop the copy when it is no longer needed:
  `UPDATE "exercises" SET "equipment" = NULL WHERE id IN (SELECT id FROM "_backup_304_equipment");` and `DROP TABLE "_backup_304_equipment";`
- Seed (#365): when `backend/prisma/data/builtinExercises.json` exists, the seed upserts the built-ins from it by `id` (fields above and the rows of `exercise_photos`); otherwise it uses the hard-coded list in `seedExercises.ts`. Idempotent (unchanged rows are not written); an `id` that belongs to a user exercise is skipped, and plans, workouts and other exercises are never touched. The file is written by the read-only `npm run --prefix backend exercises:snapshot`, which reads only built-in exercises (`creatorUserId` NULL or `'1'`) and their photos.

---

<!-- PL -->

# exercises

Cel: Jeden wiersz to jedno ćwiczenie: globalne z wbudowanego katalogu albo utworzone przez użytkownika dla siebie. Wiersze globalne pochodzą z seeda, a wiersze użytkownika z API ćwiczeń albo z sync push.

## Kolumny

- `id` — klucz główny (UUID).
- `name` — nazwa wyświetlana, po polsku.
- `muscleGroups` — tablica wartości `MuscleGroup`: mięśnie, które ćwiczenie angażuje.
- `primaryMuscleGroups` — podzbiór `muscleGroups`, który ćwiczenie głównie trenuje (domyślnie pusta tablica); reszta to partie poboczne. Serwis pilnuje, żeby nie była pusta; migracja wpisała pierwszą partię istniejącym wierszom (ADR 017). Od ADR 029 wyliczana z `primaryMuscles`.
- `muscles` — szczegółowe mięśnie (`MuscleGroup`, 32 wartości bez `BACK`, `SHOULDERS`, `BICEPS`, `TRICEPS`, `FOREARMS` i `CALVES`, ADR 029, ADR 034; wiersze użytkowników mogą jeszcze mieć `BICEPS` / `TRICEPS` / `FOREARMS` / `CALVES`, czytane jako mięśnie tej partii); `muscleGroups` jest z niej wyliczana dla starych wersji. Zapis tylko ze starymi partiami wypełnia ją z nich.
- `primaryMuscles` — podzbiór `muscles`, który ćwiczenie głównie trenuje; z niego wyliczana jest `primaryMuscleGroups`.
- `equipment` — `Equipment` (`FREE_WEIGHT`, `MACHINE`, `PLATE_LOADED`, `CABLE`, `BODYWEIGHT`) albo NULL, gdy nieustawiony. Ćwiczenia wbudowane dostały go z migracji danych `fill_builtin_exercise_equipment` (#304) i z seeda, tylko tam, gdzie był NULL; maszyna Smitha, hack squat i suwnica to `PLATE_LOADED`. `Glute bridge` zostaje NULL (niejednoznaczne).
- `familyId` — opcjonalny tekst; ćwiczenia z tą samą wartością to wersje jednego ruchu na innym sprzęcie. Ustawia admin jako dane.
- `compound` — boolean albo NULL: ćwiczenie wielostawowe (`true`) albo izolowane (`false`), ustala domyślny zakres powtórzeń (ADR 030); NULL = wyliczane z mięśni.
- `timed` — boolean, domyślnie false: mierzone czasem zamiast powtórzeniami, chyba że użytkownik wybrał inaczej w `users.timedExercises` (ADR 128). Ustawia lokalny seed albo ręcznie `scripts/backfill-timed-exercises.ts`.
- `description` — opcjonalny dowolny opis.
- `creatorUserId` — właściciel (`users.id`); NULL albo historyczne id `"1"` oznacza ćwiczenie globalne, widoczne dla wszystkich. Admin może je wyczyścić w ćwiczeniu użytkownika, a wtedy staje się ono globalne i zachowuje historię (ADR 122). Duplikat można scalić z innym ćwiczeniem, co usuwa jego wiersz (ADR 123, `exercise_merges`).
- `createdAt` — kiedy wiersz został utworzony.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; ustawia Prisma.

## Niezmienniki

- Usunięcie właściciela usuwa jego ćwiczenia (`onDelete: Cascade`).
- Usunięcie ćwiczenia usuwa jego wiersze w `exercise_photos`, `workout_items`, `exercise_user_stats`, `exercise_pending_notes` i `workout_plan_items` (klucze obce).
- Indeksy na `creatorUserId` i `familyId`.
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
- Migracja `fill_builtin_exercise_equipment` ustawia `equipment` tylko w wierszach globalnych (`creatorUserId` NULL albo `'1'`), gdzie jest NULL; ręcznie ustawiona wartość i wszystkie ćwiczenia użytkowników zostają bez zmian. Przed nią id, które miały NULL, są kopiowane do `_backup_304_equipment` (poza schematem Prisma, apka jej nie czyta). Cofnięcie, potem usunięcie kopii, gdy niepotrzebna:
  `UPDATE "exercises" SET "equipment" = NULL WHERE id IN (SELECT id FROM "_backup_304_equipment");` i `DROP TABLE "_backup_304_equipment";`
- Seed (#365): gdy istnieje `backend/prisma/data/builtinExercises.json`, seed robi upsert ćwiczeń wbudowanych z niego po `id` (pola wyżej i wiersze `exercise_photos`); w przeciwnym razie używa zakodowanej listy z `seedExercises.ts`. Idempotentny (niezmienione wiersze nie są zapisywane); `id` należące do ćwiczenia użytkownika jest pomijane, a plany, treningi i inne ćwiczenia nigdy nie są ruszane. Plik tworzy `npm run --prefix backend exercises:snapshot` (tylko odczyt): czyta wyłącznie ćwiczenia wbudowane (`creatorUserId` NULL lub `'1'`) i ich zdjęcia.
