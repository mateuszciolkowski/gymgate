# users

Purpose: One row is one account. Created by registration in the `auth` module; changed by the account and profile endpoints.

## Columns

- `id` — primary key (UUID).
- `email` — login e-mail, unique.
- `password` — bcrypt hash, never the plain password.
- `firstName` — first name.
- `lastName` — last name.
- `phone` — optional phone number.
- `isAdmin` — administrator flag, default false.
- `activeWorkoutId` — the user's one workout in progress (`workouts.id`); NULL when there is none.
- `updatedAt` — when the row was last changed; set by Prisma.
- `tokenVersion` — bumped on password change or reset; access JWTs carry it as `tv` and older ones are rejected. Default 0.
- `termsVersion` — version of the terms of service the user accepted; NULL means the account was created before the terms existed.
- `termsAcceptedAt` — when the terms were accepted; NULL together with `termsVersion`.
- `defaultGymId` — the gym a new workout gets by itself (`gyms.id`); becomes NULL when the gym is deleted.
- `weeklyGoals` — the weekly workout goals over time, `[{ week, goal }]` ordered by week (ADR 022); the server merges a client's change into it by week (ADR 026); NULL when never set.
- `activePlanKey` — the plan the user trains on now (ADR 067): a plan with days' `programId`, or a one-day plan's id; the Start screen shows its days. No foreign key (a `programId` is not a row); a deleted plan leaves a stale key, which the clients treat as none. NULL when none.
- `bodyWeights` — the body weight log, `[{ date, kg }]` ordered by date, one entry a calendar day (ADR 038); a client changes one day at a time and the server merges it; NULL when never logged.
- `timedExercises` — how the user measures an exercise, `{ [exerciseId]: boolean }`, true = time, false = repetitions (ADR 128); a client changes one exercise at a time and the server merges it; an exercise not in it has its default (`exercises.timed`); NULL when never changed.
- `hintSettings` — settings of the weight hints, only what the user changed (ADR 149): plain settings plus `ranges`, `sets` and `muted` by exercise id; a client sends a change and the server merges it; NULL when never changed.
- `trainingSettings` — training settings that were set (ADR 173): `reserve`, `warmUp`, `plates`, `restEnabled`, `restSeconds`, `weightTracking`, `weightStep`, `statsUnit`; a missing key has its default; a client sends a change and the server merges it; NULL when never set.
- `coachTips` — what a coach asks for at the next workout with an exercise (ADR 177): `{ [exerciseId]: { weight, reps, note, at } }`, `weight` in kg, any of the three may be null, `at` = when it was sent. Written only by the coach's request; the end of the cooperation sets NULL. A used one stays until the next message: clients tell from the workouts that it was used. NULL when none.
- `deletionRequestedAt` — since when the account is blocked and waits to be deleted from the admin panel (ADR 110); NULL = a normal account. A blocked person cannot sign in; restoring sets NULL. Nothing deletes the account by itself.

## Invariants

- `email` is unique (unique index).
- One active workout per user: `activeWorkoutId` is unique and becomes NULL when that workout is deleted (`onDelete: SetNull`); completing a workout clears it in application code.
- Deleting a user deletes everything they own: workouts, exercises, plans, stats, notes, tokens and sync operations (foreign keys with `onDelete: Cascade`).
- An update is written to `sync_changes` by a trigger; inserts and deletes of users are not.
- The table has no creation timestamp.

---

<!-- PL -->

# users

Cel: Jeden wiersz to jedno konto. Tworzy je rejestracja w module `auth`; zmieniają je endpointy konta i profilu.

## Kolumny

- `id` — klucz główny (UUID).
- `email` — e-mail do logowania, unikalny.
- `password` — skrót bcrypt, nigdy hasło jawne.
- `firstName` — imię.
- `lastName` — nazwisko.
- `phone` — opcjonalny numer telefonu.
- `isAdmin` — flaga administratora, domyślnie false.
- `activeWorkoutId` — jedyny trwający trening użytkownika (`workouts.id`); NULL, gdy żadnego nie ma.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; ustawia Prisma.
- `tokenVersion` — zwiększany przy zmianie lub resecie hasła; tokeny dostępowe JWT niosą go jako `tv`, a starsze są odrzucane. Domyślnie 0.
- `termsVersion` — wersja regulaminu zaakceptowana przez użytkownika; NULL oznacza konto założone, zanim regulamin powstał.
- `termsAcceptedAt` — kiedy zaakceptowano regulamin; NULL razem z `termsVersion`.
- `defaultGymId` — siłownia, którą nowy trening dostaje sam (`gyms.id`); staje się NULL, gdy siłownia zostanie usunięta.
- `weeklyGoals` — cele tygodniowe w czasie, `[{ week, goal }]` uporządkowane według tygodni (ADR 022); serwer scala zmianę klienta po tygodniach (ADR 026); NULL, gdy nigdy nieustawione.
- `activePlanKey` — plan, na którym użytkownik teraz trenuje (ADR 067): `programId` planu z dniami albo id planu jednodniowego; ekran Start pokazuje jego dni. Bez klucza obcego (`programId` nie jest wierszem); usunięty plan zostawia nieaktualny klucz, który klienty traktują jak brak. NULL, gdy brak.
- `bodyWeights` — dziennik wagi ciała, `[{ date, kg }]` uporządkowany według dat, jeden wpis na dzień kalendarzowy (ADR 038); klient zmienia jeden dzień naraz, a serwer go scala; NULL, gdy nigdy nie wpisano.
- `timedExercises` — czym użytkownik mierzy ćwiczenie, `{ [exerciseId]: boolean }`, true = czas, false = powtórzenia (ADR 128); klient zmienia jedno ćwiczenie naraz, a serwer je scala; ćwiczenie spoza listy ma swój domyślny pomiar (`exercises.timed`); NULL, gdy nigdy nie zmieniono.
- `hintSettings` — ustawienia podpowiedzi ciężaru, tylko to, co użytkownik zmienił (ADR 149): zwykłe ustawienia oraz `ranges`, `sets` i `muted` po id ćwiczenia; klient wysyła zmianę, a serwer ją scala; NULL, gdy nigdy nie zmieniono.
- `trainingSettings` — ustawienia treningu, które ktoś ustawił (ADR 173): `reserve`, `warmUp`, `plates`, `restEnabled`, `restSeconds`, `weightTracking`, `weightStep`, `statsUnit`; brak klucza to wartość domyślna; klient wysyła zmianę, a serwer ją scala; NULL, gdy nigdy nie ustawiono.
- `coachTips` — o co trener prosi na następnym treningu z ćwiczeniem (ADR 177): `{ [exerciseId]: { weight, reps, note, at } }`, `weight` w kg, każde z trzech może być null, `at` = kiedy wysłano. Zapisuje to tylko żądanie trenera; koniec współpracy ustawia NULL. Wykorzystana zostaje do następnej wiadomości: klienty poznają po treningach, że była użyta. NULL, gdy nie ma.
- `deletionRequestedAt` — od kiedy konto jest zablokowane i czeka na usunięcie z panelu admina (ADR 110); NULL = zwykłe konto. Zablokowana osoba się nie zaloguje; przywrócenie ustawia NULL. Nic nie usuwa konta samo.

## Niezmienniki

- `email` jest unikalny (indeks unikalny).
- Jeden aktywny trening na użytkownika: `activeWorkoutId` jest unikalny i staje się NULL, gdy ten trening zostanie usunięty (`onDelete: SetNull`); zakończenie treningu czyści go w kodzie aplikacji.
- Usunięcie użytkownika usuwa wszystko, co do niego należy: treningi, ćwiczenia, plany, statystyki, notatki, tokeny i operacje synchronizacji (klucze obce z `onDelete: Cascade`).
- Zmianę wiersza wyzwalacz zapisuje do `sync_changes`; dodania i usunięcia użytkowników nie są zapisywane.
- Tabela nie ma znacznika czasu utworzenia.
