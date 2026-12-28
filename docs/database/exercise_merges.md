# exercise_merges

Purpose: One row says that an exercise was merged into another one in the admin panel (ADR 123), so an id a device still sends after being offline leads to the right exercise.

## Columns

- `fromId` — primary key; id of the exercise that no longer exists, so not a foreign key.
- `intoId` — the exercise that stayed (`exercises.id`).
- `createdAt` — when they were merged.

## Invariants

- `intoId` never points at a merged exercise: a further merge moves the older rows on.
- Deleting the exercise that stayed deletes its rows (`onDelete: Cascade`).
- Not synced and never sent to a client.
- Index: `intoId`.

---

<!-- PL -->

# exercise_merges

Cel: Jeden wiersz mówi, że ćwiczenie scalono z innym w panelu admina (ADR 123), dzięki czemu id, które urządzenie wysyła jeszcze po pracy offline, prowadzi do właściwego ćwiczenia.

## Kolumny

- `fromId` — klucz główny; id ćwiczenia, którego już nie ma, dlatego nie jest kluczem obcym.
- `intoId` — ćwiczenie, które zostało (`exercises.id`).
- `createdAt` — kiedy je scalono.

## Niezmienniki

- `intoId` nigdy nie wskazuje scalonego ćwiczenia: kolejne scalenie przesuwa starsze wiersze dalej.
- Usunięcie ćwiczenia, które zostało, usuwa jego wiersze (`onDelete: Cascade`).
- Bez synchronizacji, nigdy nie trafia do klienta.
- Indeks: `intoId`.
