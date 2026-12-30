# workout_shares

Purpose: One row is a link to a finished workout that opens without an account (#661, ADR 156).

## Columns

- `token` — random part of the address, 128 bits as 22 characters; the primary key.
- `workoutId` — the shared workout (`workouts.id`).
- `createdAt` — when the link was made.

## Invariants

- At most one link per workout (unique `workoutId`). Switching it off deletes the row.
- Only the owner of the workout makes or deletes it, and only a `COMPLETED` workout is shown: application code.
- Deleted together with the workout, so also with the account (`onDelete: Cascade`).
- Not synced: no trigger and no local table in the app.

---

<!-- PL -->

# workout_shares

Cel: Jeden wiersz to link do zakończonego treningu, który otwiera się bez konta (#661, ADR 156).

## Kolumny

- `token` — losowa część adresu, 128 bitów jako 22 znaki; klucz główny.
- `workoutId` — udostępniony trening (`workouts.id`).
- `createdAt` — kiedy link powstał.

## Niezmienniki

- Najwyżej jeden link na trening (unikalne `workoutId`). Wyłączenie linku usuwa wiersz.
- Tworzy go i usuwa tylko właściciel treningu, a widać tylko trening `COMPLETED`: kod aplikacji.
- Usuwany razem z treningiem, więc także z kontem (`onDelete: Cascade`).
- Bez synchronizacji: nie ma wyzwalacza ani tabeli lokalnej w apce.
