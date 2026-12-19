# workout_plan_items

Purpose: One row places one exercise in a plan. Written together with the plan, by the plan API or by sync push.

## Columns

- `id` — primary key (UUID).
- `planId` — the plan (`workout_plans.id`).
- `exerciseId` — the exercise (`exercises.id`).
- `orderInPlan` — position of the exercise in the plan.
- `alternativeExerciseIds` — up to two exercises to do instead, e.g. when the machine is taken (#295). Plain ids, not foreign keys: an id of a deleted exercise stays and the clients skip it. Empty by default.
- `supersetGroup` — superset (#341): the two neighbouring exercises of a pair share this id; null = not in a pair. The API accepts only groups of exactly two exercises; a group that no longer forms a neighbouring pair is ignored by the clients.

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
- `alternativeExerciseIds` — do dwóch ćwiczeń zamiennych, np. gdy maszyna jest zajęta (#295). Zwykłe id, nie klucze obce: id usuniętego ćwiczenia zostaje, a klienci je pomijają. Domyślnie puste.
- `supersetGroup` — superseria (#341): dwa sąsiednie ćwiczenia pary mają to samo id; null = poza parą. API przyjmuje tylko grupy dokładnie dwóch ćwiczeń; grupę, która nie tworzy już sąsiedniej pary, klienci pomijają.

## Niezmienniki

- `planId` razem z `exerciseId` jest unikalne: ćwiczenie występuje w planie raz (indeks unikalny).
- Usuwane razem z planem albo z ćwiczeniem (`onDelete: Cascade`).
- Tabela nie ma znaczników czasu.
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
