# pending_notes

Purpose: One row is a note waiting for the next workout with an exercise; the local copy of the server table `exercise_pending_notes`. Written by the repositories and by pull.

## Columns

- `id` — primary key; the same id as on the server.
- `exercise_id` — the exercise (`exercises.id`).
- `note` — text of the note.
- `updated_at` — when the row was last changed; ISO-8601 UTC text.

## Invariants

- `exercise_id` is unique: one pending note per exercise (unique index). There is no user column, because the local database holds one user.
- No foreign keys: related rows are removed by the repositories, and pull may apply rows in any order.

---

<!-- PL -->

# pending_notes

Cel: Jeden wiersz to notatka czekająca na następny trening z ćwiczeniem; lokalna kopia serwerowej tabeli `exercise_pending_notes`. Zapisują go repozytoria oraz pull.

## Kolumny

- `id` — klucz główny; to samo id co na serwerze.
- `exercise_id` — ćwiczenie (`exercises.id`).
- `note` — treść notatki.
- `updated_at` — kiedy wiersz został ostatnio zmieniony; tekst ISO-8601 UTC.

## Niezmienniki

- `exercise_id` jest unikalne: jedna oczekująca notatka na ćwiczenie (indeks unikalny). Nie ma kolumny użytkownika, bo lokalna baza trzyma dane jednego użytkownika.
- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
