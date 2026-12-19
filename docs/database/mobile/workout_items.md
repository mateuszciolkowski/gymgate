# workout_items

Purpose: One row is one exercise performed in a workout; the local copy of the server table `workout_items`. Written by the repositories and by pull.

## Columns

- `id` — primary key; the same id as on the server.
- `workout_id` — the workout (`workouts.id`).
- `exercise_id` — the exercise (`exercises.id`).
- `order_in_workout` — position of the exercise in the workout.
- `notes` — note for this workout.
- `previous_note` — one-time carry-over of the note from the previous workout with this exercise.
- `gym_machine_id` — the user's machine the exercise was done on (`gym_machines.id`); NULL means the standard machine of the workout's gym.
- `usual_ratio` — 1 when the user said this machine has the same ratio as usual ("Takie samo przełożenie jak zwykle"); default 0.
- `superset_group` — id of the superset pair (#341): two exercises of the workout with the same value are shown together in one frame as A1/A2; NULL means not in a pair. Copied from the plan, or set when the pair is made in the workout (then never written to the plan).
- `created_at` — when the row was created; ISO-8601 UTC text.
- `updated_at` — when the row was last changed; ISO-8601 UTC text.

## Invariants

- No foreign keys: related rows are removed by the repositories, and pull may apply rows in any order.
- Indexes: `workout_id`; `exercise_id`.

---

<!-- PL -->

# workout_items

Cel: Jeden wiersz to jedno ćwiczenie wykonane w treningu; lokalna kopia serwerowej tabeli `workout_items`. Zapisują go repozytoria oraz pull.

## Kolumny

- `id` — klucz główny; to samo id co na serwerze.
- `workout_id` — trening (`workouts.id`).
- `exercise_id` — ćwiczenie (`exercises.id`).
- `order_in_workout` — pozycja ćwiczenia w treningu.
- `notes` — notatka do tego treningu.
- `previous_note` — jednorazowo przeniesiona notatka z poprzedniego treningu z tym ćwiczeniem.
- `gym_machine_id` — maszyna użytkownika, na której robiono ćwiczenie (`gym_machines.id`); NULL oznacza standardową maszynę siłowni treningu.
- `usual_ratio` — 1, gdy użytkownik uznał, że ta maszyna ma takie samo przełożenie jak zwykle ("Takie samo przełożenie jak zwykle"); domyślnie 0.
- `superset_group` — id pary superserii (#341): dwa ćwiczenia treningu z tą samą wartością są pokazane razem w jednej ramce jako A1/A2; NULL oznacza brak pary. Kopiowane z planu albo ustawiane, gdy para powstaje w treningu (wtedy nigdy nie trafia do planu).
- `created_at` — kiedy wiersz został utworzony; tekst ISO-8601 UTC.
- `updated_at` — kiedy wiersz został ostatnio zmieniony; tekst ISO-8601 UTC.

## Niezmienniki

- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
- Indeksy: `workout_id`; `exercise_id`.
