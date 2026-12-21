# workout_plan_versions

Purpose: One row is the snapshot of one version of a plan (ADR 046): name, short name, visibility and exercises. Written by the plan repository on create, on every edit (the row of the current version) and on "Utwórz nową wersję" (a new row).

## Columns

- `id` — primary key (UUID).
- `planId` — the plan (`workout_plans.id`).
- `version` — number of the version within the plan, from 1 (`workout_plans.currentVersion` is the newest).
- `name` — plan name at that moment.
- `shortName` — short label at that moment.
- `isPublic` — visibility at that moment.
- `exercises` — JSON array `[{ exerciseId, name }]` in plan order; names are copied so the history stays readable after an exercise is renamed or deleted.
- `edits` — JSON array `[{ at, exercises }]`, oldest first (ADR 069): the version's exercise lists over time; an edit that changes the exercises (ids or order) appends the new list, the first entry is the list the version had since it started; at most 50 entries; NULL when never edited since the log was added.
- `createdAt` — when the version started; it dates the workouts that have no `workoutPlanVersion`.

## Invariants

- `planId` with `version` is unique (unique index).
- Only the row of `workout_plans.currentVersion` is updated (by a normal edit); older rows never change: application code. Before ADR 046 every edit added a row; the migration made the newest of them the current version.
- The row of the current version equals the plan as it is now; the merge of built-in series (#338) wrote the older "- vN" plans as versions 1..N-1 in this shape.
- Deleted together with the plan (`onDelete: Cascade`).
- Visible to whoever can edit the plan: application code.
- Not synced to the native app: the table has no trigger writing to `sync_changes`.

---

<!-- PL -->

# workout_plan_versions

Cel: Jeden wiersz to migawka jednej wersji planu (ADR 046): nazwa, skrót, widoczność i ćwiczenia. Zapisuje ją repozytorium planów przy utworzeniu, przy każdej edycji (wiersz bieżącej wersji) i przy „Utwórz nową wersję” (nowy wiersz).

## Kolumny

- `id` — klucz główny (UUID).
- `planId` — plan (`workout_plans.id`).
- `version` — numer wersji w obrębie planu, od 1 (`workout_plans.currentVersion` to najnowsza).
- `name` — nazwa planu w tamtym momencie.
- `shortName` — krótka etykieta w tamtym momencie.
- `isPublic` — widoczność w tamtym momencie.
- `exercises` — tablica JSON `[{ exerciseId, name }]` w kolejności planu; nazwy są kopiowane, żeby historia była czytelna po zmianie nazwy albo usunięciu ćwiczenia.
- `edits` — tablica JSON `[{ at, exercises }]`, od najstarszego (ADR 069): listy ćwiczeń wersji w czasie; edycja, która zmienia ćwiczenia (identyfikatory albo kolejność), dopisuje nową listę, pierwszy wpis to lista od początku wersji; najwyżej 50 wpisów; NULL, gdy wersji nie edytowano od dodania dziennika.
- `createdAt` — kiedy wersja się zaczęła; datuje treningi bez `workoutPlanVersion`.

## Niezmienniki

- `planId` razem z `version` jest unikalne (indeks unikalny).
- Zmienia się tylko wiersz `workout_plans.currentVersion` (zwykła edycja); starsze wiersze nigdy: kod aplikacji. Przed ADR 046 każda edycja dodawała wiersz; migracja uczyniła najnowszy z nich wersją bieżącą.
- Wiersz wersji bieżącej równa się planowi w obecnym stanie; scalenie serii wbudowanych (#338) zapisało dawne plany „- vN” jako wersje 1..N-1 w tym kształcie.
- Usuwane razem z planem (`onDelete: Cascade`).
- Widoczne dla każdego, kto może edytować plan: kod aplikacji.
- Nie jest synchronizowana z aplikacją natywną: tabela nie ma wyzwalacza piszącego do `sync_changes`.
