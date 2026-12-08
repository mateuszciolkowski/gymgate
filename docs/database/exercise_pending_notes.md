# exercise_pending_notes

Purpose: One row is a note waiting to be shown the next time the user adds this exercise to a workout. Saved (upsert) when the user writes a note; deleted when the exercise is added to a workout.

## Columns

- `id` — primary key (UUID).
- `userId` — owner (`users.id`).
- `exerciseId` — the exercise (`exercises.id`).
- `note` — text of the note.
- `createdAt` — when the row was created.
- `updatedAt` — when the row was last changed; set by Prisma.

## Invariants

- `userId` with `exerciseId` is unique: one pending note per exercise per user (unique index).
- Deleted together with the user or with the exercise (`onDelete: Cascade`).
- Every insert, update and delete is written to `sync_changes` by a trigger.

---

<!-- PL -->

# exercise_pending_notes

Cel: Jeden wiersz to notatka czekająca na pokazanie przy następnym dodaniu tego ćwiczenia do treningu. Zapisywana (upsert), gdy użytkownik wpisuje notatkę; usuwana, gdy ćwiczenie trafia do treningu.

## Kolumny

- `id` — klucz główny (UUID).
- `userId` — właściciel (`users.id`).
- `exerciseId` — ćwiczenie (`exercises.id`).
- `note` — treść notatki.
- `createdAt` — kiedy wiersz został utworzony.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; ustawia Prisma.

## Niezmienniki

- `userId` razem z `exerciseId` jest unikalne: jedna oczekująca notatka na ćwiczenie na użytkownika (indeks unikalny).
- Usuwane razem z użytkownikiem albo z ćwiczeniem (`onDelete: Cascade`).
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
