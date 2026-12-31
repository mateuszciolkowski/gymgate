# shared_machines

Purpose: One row is one ready machine at a gym that everybody can pick (ADR 167), a copy an admin made of a user's machine, without its author. The admin can add a brand and a photo of their own (ADR 168).

## Columns

- `id` — primary key (UUID).
- `gymId` — the shared gym the machine stands in (`gyms.id`).
- `name` — name given by the admin, 1-40 characters.
- `brand` — who made it, at most 40 characters, to tell the same machine at other gyms later (ADR 168); NULL when nobody wrote it.
- `station` — the equipment, as in `gym_machines.station`; NULL when only `exerciseIds` say what it is for.
- `exerciseIds` — shared exercises it is for; empty means every exercise of the `station`.
- `thumb` — small photo for the lists, JPEG in base64; NULL without a photo.
- `image` — the full photo, JPEG in base64; read one at a time, never in a list.
- `createdAt` — when the admin shared it.
- `updatedAt` — when the row was last changed.

## Invariants

- Nothing in the row tells who added the machine; the admin's log does (`admin_log`, `MACHINE_SHARED`).
- It never carries the id of a private exercise, and it always says what it is for: a `station` or `exerciseIds`.
- Removing it clears `thumb` of the machines picked from it that have no own photo, and their `sharedId`; the machines stay.
- Deleting the gym deletes the row (`onDelete: Cascade`).
- Not synced: no trigger and no local table in the app; the lists are read online.
- Index: `gymId`.

---

<!-- PL -->

# shared_machines

Cel: Jeden wiersz to jedna gotowa maszyna na siłowni, którą może wybrać każdy (ADR 167): kopia maszyny użytkownika zrobiona przez administratora, bez autora. Administrator może dodać markę i własne zdjęcie (ADR 168).

## Kolumny

- `id` — klucz główny (UUID).
- `gymId` — wspólna siłownia, w której stoi maszyna (`gyms.id`).
- `name` — nazwa nadana przez administratora, 1-40 znaków.
- `brand` — producent, najwyżej 40 znaków, żeby później rozpoznać tę samą maszynę na innych siłowniach (ADR 168); NULL, gdy nikt go nie wpisał.
- `station` — sprzęt, jak w `gym_machines.station`; NULL, gdy przeznaczenie mówią tylko `exerciseIds`.
- `exerciseIds` — wspólne ćwiczenia, do których jest; puste oznacza każde ćwiczenie ze `station`.
- `thumb` — małe zdjęcie do list, JPEG w base64; NULL bez zdjęcia.
- `image` — pełne zdjęcie, JPEG w base64; czytane pojedynczo, nigdy w liście.
- `createdAt` — kiedy administrator ją udostępnił.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony.

## Niezmienniki

- Nic w wierszu nie mówi, kto dodał maszynę; mówi to dziennik administratora (`admin_log`, `MACHINE_SHARED`).
- Nigdy nie niesie id prywatnego ćwiczenia i zawsze mówi, do czego jest: `station` albo `exerciseIds`.
- Usunięcie czyści `thumb` wybranych z niej maszyn bez własnego zdjęcia oraz ich `sharedId`; maszyny zostają.
- Usunięcie siłowni usuwa wiersz (`onDelete: Cascade`).
- Bez synchronizacji: nie ma wyzwalacza ani tabeli lokalnej w apce; listy są czytane online.
- Indeks: `gymId`.
