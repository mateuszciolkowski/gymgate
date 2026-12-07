# workout_plan_items

Purpose: One row places one exercise in a plan. Written together with the plan, by the plan API or by sync push.

## Columns

- `id` — primary key (UUID).
- `planId` — the plan (`workout_plans.id`).
- `exerciseId` — the exercise (`exercises.id`).
- `orderInPlan` — position of the exercise in the plan.

## Invariants

- `planId` with `exerciseId` is unique: an exercise appears in a plan once (unique index).
- Deleted together with the plan or with the exercise (`onDelete: Cascade`).
- The table has no timestamps.
- Every insert, update and delete is written to `sync_changes` by a trigger.

---

<!-- PL -->

# workout_plan_items

Cel: Jeden wiersz umieszcza jedno ćwiczenie w planie. Zapisywany razem z planem, przez API planów albo przez sync push.

## Kolumny

- `id` — klucz główny (UUID).
- `planId` — plan (`workout_plans.id`).
- `exerciseId` — ćwiczenie (`exercises.id`).
- `orderInPlan` — pozycja ćwiczenia w planie.

## Niezmienniki

- `planId` razem z `exerciseId` jest unikalne: ćwiczenie występuje w planie raz (indeks unikalny).
- Usuwane razem z planem albo z ćwiczeniem (`onDelete: Cascade`).
- Tabela nie ma znaczników czasu.
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
