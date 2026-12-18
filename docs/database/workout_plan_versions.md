# workout_plan_versions

Purpose: One row is a read-only snapshot of a plan after one change (the plan's history). Written by the plan repository on every create and edit.

## Columns

- `id` — primary key (UUID).
- `planId` — the plan (`workout_plans.id`).
- `version` — consecutive number of the snapshot within the plan.
- `name` — plan name at that moment.
- `shortName` — short label at that moment.
- `isPublic` — visibility at that moment.
- `exercises` — JSON array `[{ exerciseId, name }]` in plan order; names are copied so the history stays readable after an exercise is renamed or deleted.
- `createdAt` — when the snapshot was taken.

## Invariants

- `planId` with `version` is unique (unique index).
- Rows are never updated: application code.
- The newest version always equals the plan as it is now, so the next edit gets the next number; the merge of built-in series (#338) wrote the older "- vN" plans as versions 1..N-1 in this shape.
- Deleted together with the plan (`onDelete: Cascade`).
- Visible to whoever can edit the plan: application code.
- Not synced to the native app: the table has no trigger writing to `sync_changes`.

---

<!-- PL -->

# workout_plan_versions

Cel: Jeden wiersz to migawka planu tylko do odczytu, zrobiona po jednej zmianie (historia planu). Zapisuje ją repozytorium planów przy każdym utworzeniu i edycji.

## Kolumny

- `id` — klucz główny (UUID).
- `planId` — plan (`workout_plans.id`).
- `version` — kolejny numer migawki w obrębie planu.
- `name` — nazwa planu w tamtym momencie.
- `shortName` — krótka etykieta w tamtym momencie.
- `isPublic` — widoczność w tamtym momencie.
- `exercises` — tablica JSON `[{ exerciseId, name }]` w kolejności planu; nazwy są kopiowane, żeby historia była czytelna po zmianie nazwy albo usunięciu ćwiczenia.
- `createdAt` — kiedy migawka została zrobiona.

## Niezmienniki

- `planId` razem z `version` jest unikalne (indeks unikalny).
- Wiersze nigdy nie są zmieniane: kod aplikacji.
- Najnowsza wersja zawsze równa się planowi w obecnym stanie, więc kolejna edycja dostaje następny numer; scalenie serii wbudowanych (#338) zapisało dawne plany „- vN” jako wersje 1..N-1 w tym kształcie.
- Usuwane razem z planem (`onDelete: Cascade`).
- Widoczne dla każdego, kto może edytować plan: kod aplikacji.
- Nie jest synchronizowana z aplikacją natywną: tabela nie ma wyzwalacza piszącego do `sync_changes`.
