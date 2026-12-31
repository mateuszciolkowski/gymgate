# gym_machines

Purpose: One row is one machine of a user in a gym, a variant of equipment with its own name (e.g. "Brama szeroka"). Ratios between machines are computed on the devices, not stored (ADR 035).

## Columns

- `id` — primary key (UUID); an offline create brings its own.
- `userId` — owner of the machine (`users.id`).
- `gymId` — the gym the machine stands in (`gyms.id`).
- `name` — name given by the user.
- `ordinary` — true when the row only names the machine of the items without `gymMachineId`; set at the create, never changed (ADR 165).
- `station` — the equipment it stands for (`cable`, `legPress`, `ex:<exercise id>`, …), counted by the clients; NULL on rows older than ADR 165.
- `exerciseIds` — exercises the user picked for it; empty means every exercise of the `station`.
- `thumb` — small square JPEG in base64 for the lists, at most 24 000 characters; NULL without a photo.
- `brand` — who made it, at most 40 characters (ADR 169); NULL when nobody wrote it.
- `sharedId` — the ready machine it was picked from or was made into (`shared_machines.id`, ADR 167); NULL otherwise.
- `createdAt` — when the row was created.
- `updatedAt` — when the row was last changed; orders sync changes.

## Invariants

- A machine is private: its owner sees it, and an admin sees the name and the photo of one at a shared gym, without the owner (ADR 167). The owner never changes.
- Deleting the user or the gym deletes the machine (`onDelete: Cascade`); `workout_items.gymMachineId` of its items becomes NULL (`onDelete: SetNull`).
- Every insert, update and delete is written to `sync_changes` by a trigger, for the owner.
- An `ordinary` row is never linked from `workout_items`, and older clients do not get it.
- `thumb` comes from the row in `gym_machine_photos`, else from the picked ready machine.
- Indexes: `userId`, `gymId`, `sharedId`.

---

<!-- PL -->

# gym_machines

Cel: Jeden wiersz to jedna maszyna użytkownika na siłowni, wariant sprzętu z własną nazwą (np. „Brama szeroka"). Przeliczniki między maszynami liczą urządzenia, nie są zapisywane (ADR 035).

## Kolumny

- `id` — klucz główny (UUID); maszyna dodana offline ma własny.
- `userId` — właściciel maszyny (`users.id`).
- `gymId` — siłownia, w której stoi maszyna (`gyms.id`).
- `name` — nazwa nadana przez użytkownika.
- `ordinary` — true, gdy wiersz tylko nazywa maszynę pozycji bez `gymMachineId`; ustawiane przy dodaniu, nie zmienia się (ADR 165).
- `station` — sprzęt, który opisuje (`cable`, `legPress`, `ex:<exercise id>`, …), liczony przez klientów; NULL w wierszach starszych niż ADR 165.
- `exerciseIds` — ćwiczenia wybrane do niej przez użytkownika; puste oznacza każde ćwiczenie ze `station`.
- `thumb` — mały kwadratowy JPEG w base64 do list, najwyżej 24 000 znaków; NULL bez zdjęcia.
- `brand` — producent, najwyżej 40 znaków (ADR 169); NULL, gdy nikt go nie wpisał.
- `sharedId` — gotowa maszyna, z której ją wybrano albo którą z niej zrobiono (`shared_machines.id`, ADR 167); w pozostałych wierszach NULL.
- `createdAt` — kiedy wiersz powstał.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; porządkuje zmiany w synchronizacji.

## Niezmienniki

- Maszyna jest prywatna: widzi ją właściciel, a administrator widzi nazwę i zdjęcie tych na wspólnych siłowniach, bez właściciela (ADR 167). Właściciel się nie zmienia.
- Usunięcie użytkownika albo siłowni usuwa maszynę (`onDelete: Cascade`); `workout_items.gymMachineId` jej pozycji zmienia się na NULL (`onDelete: SetNull`).
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`, dla właściciela.
- Wiersz `ordinary` nigdy nie jest wiązany z `workout_items`, a starsi klienci go nie dostają.
- `thumb` pochodzi z wiersza w `gym_machine_photos`, a gdy go nie ma, z wybranej gotowej maszyny.
- Indeksy: `userId`, `gymId`, `sharedId`.
