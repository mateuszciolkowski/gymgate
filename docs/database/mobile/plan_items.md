# plan_items

Purpose: One row places one exercise in a plan; the local copy of the server table `workout_plan_items`. Written together with the plan.

## Columns

- `id` — primary key; the same id as on the server.
- `plan_id` — the plan (`plans.id`).
- `exercise_id` — the exercise (`exercises.id`).
- `order_in_plan` — position of the exercise in the plan.
- `alternative_exercise_ids` — JSON text array of up to 2 exercise ids to do instead (#295), default `[]`; may keep ids of deleted exercises, readers skip ids they cannot resolve.
- `superset_group` — id of the superset pair (#341): two plan exercises with the same value (neighbours in the plan editor) form a pair; NULL means not in a pair. Adding either of them to a workout adds both, with this value on their workout items.

## Invariants

- `plan_id` with `exercise_id` is unique: an exercise appears in a plan once (unique index).
- No foreign keys: related rows are removed by the repositories, and pull may apply rows in any order.

---

<!-- PL -->

# plan_items

Cel: Jeden wiersz umieszcza jedno ćwiczenie w planie; lokalna kopia serwerowej tabeli `workout_plan_items`. Zapisywany razem z planem.

## Kolumny

- `id` — klucz główny; to samo id co na serwerze.
- `plan_id` — plan (`plans.id`).
- `exercise_id` — ćwiczenie (`exercises.id`).
- `order_in_plan` — pozycja ćwiczenia w planie.
- `alternative_exercise_ids` — tablica JSON (tekst) z maksymalnie 2 id ćwiczeń do wykonania zamiennie (#295), domyślnie `[]`; może zawierać id usuniętych ćwiczeń, odczyt pomija id, których nie da się rozwiązać.
- `superset_group` — id pary superserii (#341): dwa ćwiczenia planu z tą samą wartością (sąsiednie w edytorze planu) tworzą parę; NULL oznacza brak pary. Dodanie któregokolwiek z nich do treningu dodaje oba, z tą wartością na pozycjach treningu.

## Niezmienniki

- `plan_id` razem z `exercise_id` jest unikalne: ćwiczenie występuje w planie raz (indeks unikalny).
- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
