# gyms

Purpose: One row is one gym the user can pick: visible to everyone or added by the user; the local copy of the server table `gyms`.

## Columns

- `id` — primary key; made on the phone for a gym added here.
- `name` — name of the gym.
- `street` — street with the number; NULL when unknown.
- `city` — city or village; NULL when unknown.
- `latitude` — latitude (WGS 84); NULL when the place is not known.
- `longitude` — longitude (WGS 84); NULL when the place is not known.
- `website` — page of the gym (`http(s)://`), NULL when not given.
- `creator_user_id` — author of a private gym; NULL means visible to everyone.
- `created_at` — when the row was created.
- `updated_at` — when the row was last changed.

## Invariants

- Deleting a gym clears `workouts.gym_id` and `profile.default_gym_id` and deletes its `gym_machines`; `workouts.gym_name` stays: application code.
- The migration that adds the table also clears the sync cursor, so the first sync after the update takes a full snapshot with every gym. Unsent changes stay in `outbox`.

---

<!-- PL -->

# gyms

Cel: Jeden wiersz to jedna siłownia do wyboru: widoczna dla wszystkich albo dodana przez użytkownika; lokalna kopia serwerowej tabeli `gyms`.

## Kolumny

- `id` — klucz główny; dla siłowni dodanej tutaj nadany w telefonie.
- `name` — nazwa siłowni.
- `street` — ulica z numerem; NULL, gdy nieznana.
- `city` — miasto albo wieś; NULL, gdy nieznane.
- `latitude` — szerokość geograficzna (WGS 84); NULL, gdy miejsce jest nieznane.
- `longitude` — długość geograficzna (WGS 84); NULL, gdy miejsce jest nieznane.
- `website` — strona siłowni (`http(s)://`), NULL, gdy jej nie podano.
- `creator_user_id` — autor prywatnej siłowni; NULL oznacza widoczną dla wszystkich.
- `created_at` — kiedy wiersz powstał.
- `updated_at` — kiedy wiersz został ostatnio zmieniony.

## Niezmienniki

- Usunięcie siłowni czyści `workouts.gym_id` i `profile.default_gym_id` oraz usuwa jej `gym_machines`; `workouts.gym_name` zostaje: kod aplikacji.
- Migracja dodająca tabelę czyści też kursor synchronizacji, więc pierwsza synchronizacja po aktualizacji pobiera pełną kopię ze wszystkimi siłowniami. Niewysłane zmiany zostają w `outbox`.
