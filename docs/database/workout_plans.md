# workout_plans

Purpose: One row is one workout plan: a named, ordered list of exercises. Built-in plans come from the seed; user plans from the plan API or from sync push.

## Columns

- `id` — primary key (UUID).
- `name` — plan name.
- `shortName` — optional short label.
- `creatorUserId` — owner (`users.id`); NULL means a built-in plan.
- `isPublic` — true when other users can see and use the plan; default false.
- `createdAt` — when the row was created.
- `updatedAt` — when the row was last changed; set by Prisma.

## Invariants

- `creatorUserId` with `name` is unique: one user cannot have two plans with the same name (unique index).
- A public plan may contain only global exercises (`exercises.creatorUserId` NULL or `"1"`): application code, the API answers 400 with the offending names.
- Deleting a plan deletes its rows in `workout_plan_items`, `workout_plan_versions` and `user_favorite_plans`; workouts stay, with `workouts.workoutPlanId` set to NULL.
- Every change of a plan adds a snapshot to `workout_plan_versions`: application code.
- Every insert, update and delete is written to `sync_changes` by a trigger.

---

<!-- PL -->

# workout_plans

Cel: Jeden wiersz to jeden plan treningowy: nazwana, uporządkowana lista ćwiczeń. Plany wbudowane pochodzą z seeda, a plany użytkowników z API planów albo z sync push.

## Kolumny

- `id` — klucz główny (UUID).
- `name` — nazwa planu.
- `shortName` — opcjonalna krótka etykieta.
- `creatorUserId` — właściciel (`users.id`); NULL oznacza plan wbudowany.
- `isPublic` — true, gdy inni użytkownicy widzą plan i mogą z niego korzystać; domyślnie false.
- `createdAt` — kiedy wiersz został utworzony.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; ustawia Prisma.

## Niezmienniki

- `creatorUserId` razem z `name` jest unikalne: jeden użytkownik nie może mieć dwóch planów o tej samej nazwie (indeks unikalny).
- Plan publiczny może zawierać tylko ćwiczenia globalne (`exercises.creatorUserId` NULL albo `"1"`): kod aplikacji, API odpowiada 400 z nazwami niepasujących ćwiczeń.
- Usunięcie planu usuwa jego wiersze w `workout_plan_items`, `workout_plan_versions` i `user_favorite_plans`; treningi zostają, a `workouts.workoutPlanId` dostaje NULL.
- Każda zmiana planu dopisuje migawkę do `workout_plan_versions`: kod aplikacji.
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
