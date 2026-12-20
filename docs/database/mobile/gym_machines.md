# gym_machines

Purpose: One row is one machine the user named inside a gym (for example "Brama wąska"), so weights on machines with a different ratio are told apart (#304); the local copy of the user's own rows of the server table `gym_machines`.

## Columns

- `id` — primary key; made on the phone for a machine added here.
- `gym_id` — the gym the machine stands in (`gyms.id`).
- `name` — the user's name of the machine; trimmed, 1–40 characters.
- `created_at` — when the row was created.
- `updated_at` — when the row was last changed.

## Invariants

- Only the signed-in user's machines are stored: pull sends no one else's.
- Deleting a machine clears `workout_items.gym_machine_id` of its items; deleting a gym deletes its machines the same way: application code.
- The migration that adds the table also clears the sync cursor, so the first sync after the update takes a full snapshot with every machine and the machine of every workout item. Unsent changes stay in `outbox`.

---

<!-- PL -->

# gym_machines

Cel: Jeden wiersz to jedna maszyna nazwana przez użytkownika w siłowni (na przykład "Brama wąska"), żeby rozróżnić ciężary na maszynach z innym przełożeniem (#304); lokalna kopia własnych wierszy użytkownika z serwerowej tabeli `gym_machines`.

## Kolumny

- `id` — klucz główny; dla maszyny dodanej tutaj nadany w telefonie.
- `gym_id` — siłownia, w której stoi maszyna (`gyms.id`).
- `name` — nazwa maszyny nadana przez użytkownika; przycięta, 1–40 znaków.
- `created_at` — kiedy wiersz powstał.
- `updated_at` — kiedy wiersz został ostatnio zmieniony.

## Niezmienniki

- Przechowywane są tylko maszyny zalogowanego użytkownika: pull nie wysyła cudzych.
- Usunięcie maszyny czyści `workout_items.gym_machine_id` jej pozycji; usunięcie siłowni tak samo usuwa jej maszyny: kod aplikacji.
- Migracja dodająca tabelę czyści też kursor synchronizacji, więc pierwsza synchronizacja po aktualizacji pobiera pełną kopię ze wszystkimi maszynami i maszyną każdej pozycji treningu. Niewysłane zmiany zostają w `outbox`.
