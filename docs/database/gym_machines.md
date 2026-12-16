# gym_machines

Purpose: One row is one machine of a user in a gym, a variant of equipment with its own name (e.g. "Brama szeroka"). Ratios between machines are computed on the devices, not stored (ADR 035).

## Columns

- `id` — primary key (UUID); an offline create brings its own.
- `userId` — owner of the machine (`users.id`).
- `gymId` — the gym the machine stands in (`gyms.id`).
- `name` — name given by the user.
- `createdAt` — when the row was created.
- `updatedAt` — when the row was last changed; orders sync changes.

## Invariants

- A machine is private: only its owner sees it, and the owner never changes.
- Deleting the user or the gym deletes the machine (`onDelete: Cascade`); `workout_items.gymMachineId` of its items becomes NULL (`onDelete: SetNull`).
- Every insert, update and delete is written to `sync_changes` by a trigger, for the owner.
- Indexes: `userId`, `gymId`.

---

<!-- PL -->

# gym_machines

Cel: Jeden wiersz to jedna maszyna użytkownika na siłowni, wariant sprzętu z własną nazwą (np. „Brama szeroka"). Przeliczniki między maszynami liczą urządzenia, nie są zapisywane (ADR 035).

## Kolumny

- `id` — klucz główny (UUID); maszyna dodana offline ma własny.
- `userId` — właściciel maszyny (`users.id`).
- `gymId` — siłownia, w której stoi maszyna (`gyms.id`).
- `name` — nazwa nadana przez użytkownika.
- `createdAt` — kiedy wiersz powstał.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; porządkuje zmiany w synchronizacji.

## Niezmienniki

- Maszyna jest prywatna: widzi ją tylko właściciel, który się nie zmienia.
- Usunięcie użytkownika albo siłowni usuwa maszynę (`onDelete: Cascade`); `workout_items.gymMachineId` jej pozycji zmienia się na NULL (`onDelete: SetNull`).
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`, dla właściciela.
- Indeksy: `userId`, `gymId`.
