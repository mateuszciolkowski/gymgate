# profile

Purpose: One row: the signed-in user; the local copy of the server table `users` without secrets. Written at login and by pull.

## Columns

- `id` — primary key; the user id.
- `email` — login e-mail.
- `first_name` — first name.
- `last_name` — last name.
- `phone` — optional phone number.
- `is_admin` — administrator flag; default false.
- `active_workout_id` — the workout in progress (`workouts.id`); NULL when there is none.
- `default_gym_id` — the gym a new workout gets by itself (`gyms.id`); NULL when not set.
- `weekly_goals` — JSON: the weekly workout goals over time, `[{ week, goal }]` ordered by week (ADR 022); NULL when never set.
- `body_weights` — JSON: the body weight log, `[{ date, kg }]` ordered by date, one entry a day (ADR 038); NULL when never set.
- `active_plan_key` — the active plan (ADR 067): a plan with days' `program_id`, or a one-day plan's id; the Start screen shows its days. Set locally and sent as `profile.setActivePlan`; NULL when none.
- `timed_exercises` — the person's own choice per exercise as JSON (ADR 128): exercise id to true (time) or false (repetitions); an exercise without a key keeps `exercises.timed`. Set locally and sent as `profile.setExerciseTimed`; NULL when none.
- `hint_settings` — JSON: the account's settings of the weight hints, only what the person changed (ADR 149); the screens read the device copy in the key-value store. Set locally and sent as `profile.setHintSettings`; NULL when never changed.
- `training_settings` — JSON: the account's training settings, only what was set (ADR 173); the screens read the device copy in the key-value store. Set locally and sent as `profile.setTrainingSettings`; NULL when never set.
- `coach_tips` — JSON: what a coach asks for at the next workout with an exercise (ADR 177), `{ [exerciseId]: { weight, reps, note, at } }`. Comes only from the server with a pull, never sent; NULL when none.

## Invariants

- The table holds exactly one row: application code.
- The password hash and token data never reach the device database.

---

<!-- PL -->

# profile

Cel: Jeden wiersz: zalogowany użytkownik; lokalna kopia serwerowej tabeli `users` bez sekretów. Zapisywany przy logowaniu oraz przez pull.

## Kolumny

- `id` — klucz główny; id użytkownika.
- `email` — e-mail do logowania.
- `first_name` — imię.
- `last_name` — nazwisko.
- `phone` — opcjonalny numer telefonu.
- `is_admin` — flaga administratora; domyślnie false.
- `active_workout_id` — trwający trening (`workouts.id`); NULL, gdy żadnego nie ma.
- `default_gym_id` — siłownia, którą nowy trening dostaje sam (`gyms.id`); NULL, gdy nieustawiona.
- `weekly_goals` — JSON: cele tygodniowe w czasie, `[{ week, goal }]` uporządkowane według tygodni (ADR 022); NULL, gdy nigdy nieustawione.
- `body_weights` — JSON: dziennik wagi ciała, `[{ date, kg }]` uporządkowany według dat, jeden wpis na dzień (ADR 038); NULL, gdy nigdy nieustawiony.
- `active_plan_key` — aktywny plan (ADR 067): `program_id` planu z dniami albo id planu jednodniowego; ekran Start pokazuje jego dni. Ustawiany lokalnie i wysyłany jako `profile.setActivePlan`; NULL, gdy brak.
- `timed_exercises` — własny wybór osoby dla ćwiczeń jako JSON (ADR 128): id ćwiczenia i true (czas) albo false (powtórzenia); ćwiczenie bez klucza zostaje przy `exercises.timed`. Ustawiany lokalnie i wysyłany jako `profile.setExerciseTimed`; NULL, gdy brak.
- `hint_settings` — JSON: ustawienia podpowiedzi ciężaru z konta, tylko to, co osoba zmieniła (ADR 149); ekrany czytają kopię z pamięci urządzenia. Ustawiane lokalnie i wysyłane jako `profile.setHintSettings`; NULL, gdy nigdy nie zmieniono.
- `training_settings` — JSON: ustawienia treningu z konta, tylko to, co ustawiono (ADR 173); ekrany czytają kopię z pamięci urządzenia. Ustawiane lokalnie i wysyłane jako `profile.setTrainingSettings`; NULL, gdy nigdy nie ustawiono.
- `coach_tips` — JSON: o co trener prosi na następnym treningu z ćwiczeniem (ADR 177), `{ [exerciseId]: { weight, reps, note, at } }`. Przychodzi tylko z serwera przy pobieraniu, nigdy nie jest wysyłane; NULL, gdy nie ma.

## Niezmienniki

- Tabela trzyma dokładnie jeden wiersz: kod aplikacji.
- Skrót hasła i dane tokenów nigdy nie trafiają do bazy na urządzeniu.
