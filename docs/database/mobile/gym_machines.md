# gym_machines

Purpose: One row is one machine the user named inside a gym (for example "Brama wąska"), so weights on machines with a different ratio are told apart (#304); the local copy of the user's own rows of the server table `gym_machines`.

## Columns

- `id` — primary key; made on the phone for a machine added here.
- `gym_id` — the gym the machine stands in (`gyms.id`).
- `name` — the user's name of the machine; trimmed, 1–40 characters.
- `ordinary` — true when the row only names the machine of the items without `gym_machine_id` (ADR 165).
- `station` — the equipment it stands for (`stationOf` in `domain/myMachines.ts`); NULL on older rows.
- `exercise_ids` — JSON array of the exercises the user picked for it; empty means every exercise of the `station`.
- `thumb` — small photo for the lists, JPEG in base64; the full one is read online.
- `brand` — who made it, at most 40 characters (ADR 169); NULL when nobody wrote it.
- `shared_id` — the ready machine it was picked from (ADR 167); NULL otherwise.
- `created_at` — when the row was created.
- `updated_at` — when the row was last changed.

## Invariants

- Only the signed-in user's machines are stored: pull sends no one else's.
- Deleting a machine clears `workout_items.gym_machine_id` of its items; deleting a gym deletes its machines the same way: application code.
- The migration that adds the table also clears the sync cursor, so the first sync after the update takes a full snapshot with every machine and the machine of every workout item. Unsent changes stay in `outbox`. The migration that adds `ordinary` clears it too, because the server sends those rows only to builds that ask for them.

---

<!-- PL -->

# gym_machines

Cel: Jeden wiersz to jedna maszyna nazwana przez użytkownika w siłowni (na przykład "Brama wąska"), żeby rozróżnić ciężary na maszynach z innym przełożeniem (#304); lokalna kopia własnych wierszy użytkownika z serwerowej tabeli `gym_machines`.

## Kolumny

- `id` — klucz główny; dla maszyny dodanej tutaj nadany w telefonie.
- `gym_id` — siłownia, w której stoi maszyna (`gyms.id`).
- `name` — nazwa maszyny nadana przez użytkownika; przycięta, 1–40 znaków.
- `ordinary` — true, gdy wiersz tylko nazywa maszynę pozycji bez `gym_machine_id` (ADR 165).
- `station` — sprzęt, który opisuje (`stationOf` w `domain/myMachines.ts`); NULL w starszych wierszach.
- `exercise_ids` — tablica JSON ćwiczeń wybranych do niej przez użytkownika; pusta oznacza każde ćwiczenie ze `station`.
- `thumb` — małe zdjęcie do list, JPEG w base64; pełne jest czytane online.
- `brand` — producent, najwyżej 40 znaków (ADR 169); NULL, gdy nikt go nie wpisał.
- `shared_id` — gotowa maszyna, z której ją wybrano (ADR 167); w pozostałych wierszach NULL.
- `created_at` — kiedy wiersz powstał.
- `updated_at` — kiedy wiersz został ostatnio zmieniony.

## Niezmienniki

- Przechowywane są tylko maszyny zalogowanego użytkownika: pull nie wysyła cudzych.
- Usunięcie maszyny czyści `workout_items.gym_machine_id` jej pozycji; usunięcie siłowni tak samo usuwa jej maszyny: kod aplikacji.
- Migracja dodająca tabelę czyści też kursor synchronizacji, więc pierwsza synchronizacja po aktualizacji pobiera pełną kopię ze wszystkimi maszynami i maszyną każdej pozycji treningu. Niewysłane zmiany zostają w `outbox`. Migracja dodająca `ordinary` też go czyści, bo serwer wysyła te wiersze tylko wersjom, które o nie proszą.
