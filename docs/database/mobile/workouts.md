# workouts

Purpose: One row is one workout of the signed-in user; the local copy of the server table `workouts`. Written by the repositories (with an `outbox` row in the same transaction) and by pull.

## Columns

- `id` — primary key; the same id as on the server.
- `user_id` — owner of the workout.
- `workout_date` — when the workout took place; ISO-8601 UTC text.
- `status` — `DRAFT` or `COMPLETED`.
- `workout_name` — optional name.
- `gym_name` — optional name of the gym.
- `gym_id` — the linked gym (`gyms.id`); NULL for none and for typed names (ADR 018).
- `location` — optional place.
- `workout_notes` — optional note for the whole workout.
- `duration_seconds` — duration in seconds; NULL when not measured.
- `workout_plan_id` — the plan the workout was started from (`plans.id`); NULL without a plan.
- `workout_plan_version` — the plan version the workout was done on (ADR 046): the plan's `current_version` when it started; NULL without a plan and for workouts from before versions, which belong to the version current at their `workout_date` (`workoutPlanVersionOf`).
- `outside_goal` — the workout does not count towards the weekly goal, the week streak and the coach's week (ADR 125); taken from the plan at the start, changed by the user; everything else counts it; default false.
- `skipped_plan_exercise_ids` — JSON array of the plan's exercise ids skipped in this workout; default `[]`.
- `start_plan` — JSON of the plan day the running workout started with (ADR 074): hints, swaps, pairs and skips use it even when a coach changed or deleted the day meanwhile. Local only, never sent or pulled; the user's own edit of the plan refreshes it; NULL without a plan, after completion and for a workout started elsewhere, which follow the live plan.
- `created_at` — when the row was created; ISO-8601 UTC text.
- `updated_at` — when the row was last changed; ISO-8601 UTC text.

## Invariants

- No foreign keys: related rows are removed by the repositories, and pull may apply rows in any order.
- Indexes: `status`; `workout_plan_id`.

---

<!-- PL -->

# workouts

Cel: Jeden wiersz to jeden trening zalogowanego użytkownika; lokalna kopia serwerowej tabeli `workouts`. Zapisują go repozytoria (z wierszem `outbox` w tej samej transakcji) oraz pull.

## Kolumny

- `id` — klucz główny; to samo id co na serwerze.
- `user_id` — właściciel treningu.
- `workout_date` — kiedy trening się odbył; tekst ISO-8601 UTC.
- `status` — `DRAFT` albo `COMPLETED`.
- `workout_name` — opcjonalna nazwa.
- `gym_name` — opcjonalna nazwa siłowni.
- `gym_id` — powiązana siłownia (`gyms.id`); NULL, gdy brak albo nazwa była wpisana ręcznie (ADR 018).
- `location` — opcjonalne miejsce.
- `workout_notes` — opcjonalna notatka do całego treningu.
- `duration_seconds` — czas trwania w sekundach; NULL, gdy nie zmierzono.
- `workout_plan_id` — plan, z którego trening wystartował (`plans.id`); NULL bez planu.
- `workout_plan_version` — wersja planu, na której zrobiono trening (ADR 046): `current_version` planu w chwili startu; NULL bez planu i dla treningów sprzed wersji, które należą do wersji bieżącej w ich `workout_date` (`workoutPlanVersionOf`).
- `outside_goal` — trening nie liczy się do celu tygodnia, serii tygodni i tygodnia u trenera (ADR 125); brane z planu na starcie, zmienia je użytkownik; wszystko inne go liczy; domyślnie false.
- `skipped_plan_exercise_ids` — tablica JSON z id ćwiczeń planu pominiętych w tym treningu; domyślnie `[]`.
- `start_plan` — JSON dnia planu, z którym zaczął się trwający trening (ADR 074): podpowiedzi, zamiany, pary i pominięcia korzystają z niego, nawet gdy trener w międzyczasie zmienił albo usunął ten dzień. Tylko lokalnie, nie jest wysyłany ani pobierany; własna edycja planu przez użytkownika go odświeża; NULL bez planu, po zakończeniu i dla treningu zaczętego gdzie indziej, które idą za bieżącym planem.
- `created_at` — kiedy wiersz został utworzony; tekst ISO-8601 UTC.
- `updated_at` — kiedy wiersz został ostatnio zmieniony; tekst ISO-8601 UTC.

## Niezmienniki

- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
- Indeksy: `status`; `workout_plan_id`.
