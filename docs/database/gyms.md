# gyms

Purpose: One row is one gym a workout can be linked to. Rows come from the import of `backend/prisma/data/gyms-pl.json` (Poland, OpenStreetMap), from an admin, or from a user who added a missing gym (ADR 018).

## Columns

- `id` — primary key (UUID); an offline create brings its own.
- `name` — name of the gym.
- `street` — street with the number; NULL when unknown.
- `city` — city or village; NULL when unknown.
- `latitude` — latitude (WGS 84); NULL when the place is not known.
- `longitude` — longitude (WGS 84); NULL when the place is not known.
- `website` — page of the gym (`http(s)://`), NULL when not given.
- `osmId` — OpenStreetMap id, e.g. `node/123`; the key of the import, NULL for gyms added by hand.
- `creatorUserId` — author of a private gym (`users.id`); NULL means visible to everyone.
- `createdAt` — when the row was created.
- `updatedAt` — when the row was last changed; orders sync changes.

## Invariants

- `osmId` is unique (unique index), so the import can run again without duplicates. The import never deletes.
- A private gym is visible only to its author; only an admin adds, changes or deletes a gym visible to everyone: application code.
- Deleting a gym sets `workouts.gymId` and `users.defaultGymId` to NULL (`onDelete: SetNull`); `workouts.gymName` stays. Deleting the author deletes the gym (`onDelete: Cascade`).
- Every insert, update and delete is written to `sync_changes` by a trigger, for everyone or only for the author.
- Index: `creatorUserId`.

---

<!-- PL -->

# gyms

Cel: Jeden wiersz to jedna siłownia, z którą można powiązać trening. Wiersze pochodzą z importu `backend/prisma/data/gyms-pl.json` (Polska, OpenStreetMap), od admina albo od użytkownika, który dodał brakującą siłownię (ADR 018).

## Kolumny

- `id` — klucz główny (UUID); siłownia dodana offline ma własny.
- `name` — nazwa siłowni.
- `street` — ulica z numerem; NULL, gdy nieznana.
- `city` — miasto albo wieś; NULL, gdy nieznane.
- `latitude` — szerokość geograficzna (WGS 84); NULL, gdy miejsce jest nieznane.
- `longitude` — długość geograficzna (WGS 84); NULL, gdy miejsce jest nieznane.
- `website` — strona siłowni (`http(s)://`), NULL, gdy jej nie podano.
- `osmId` — id z OpenStreetMap, np. `node/123`; klucz importu, NULL dla siłowni dodanych ręcznie.
- `creatorUserId` — autor prywatnej siłowni (`users.id`); NULL oznacza widoczną dla wszystkich.
- `createdAt` — kiedy wiersz powstał.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; porządkuje zmiany w synchronizacji.

## Niezmienniki

- `osmId` jest unikalne (indeks unikalny), więc import można powtórzyć bez duplikatów. Import nigdy nie usuwa.
- Prywatną siłownię widzi tylko autor; siłownię widoczną dla wszystkich dodaje, zmienia i usuwa tylko admin: kod aplikacji.
- Usunięcie siłowni ustawia `workouts.gymId` i `users.defaultGymId` na NULL (`onDelete: SetNull`); `workouts.gymName` zostaje. Usunięcie autora usuwa siłownię (`onDelete: Cascade`).
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`, dla wszystkich albo tylko dla autora.
- Indeks: `creatorUserId`.
