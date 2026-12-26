# admin_log

Purpose: One row is one thing an admin did in the admin panel (#419, ADR 107).

## Columns

- `id` — UUID.
- `adminUserId` — who did it (`users.id`, no foreign key).
- `subjectUserId` — whose account it was (`users.id`, no foreign key).
- `action` — `OPENED` = looked at the person's plans and workouts.
- `createdAt` — when.

## Invariants

- No foreign keys on purpose: an entry stays when either account is deleted.
- The panel cannot change or delete entries; the API drops those older than a year.
- Not synced: no trigger and no local table in the app.
- Index: `createdAt`.

---

<!-- PL -->

# admin_log

Cel: Jeden wiersz to jedna rzecz, którą admin zrobił w panelu admina (#419, ADR 107).

## Kolumny

- `id` — UUID.
- `adminUserId` — kto to zrobił (`users.id`, bez klucza obcego).
- `subjectUserId` — na czyim koncie (`users.id`, bez klucza obcego).
- `action` — `OPENED` = obejrzał plany i treningi tej osoby.
- `createdAt` — kiedy.

## Niezmienniki

- Celowo bez kluczy obcych: wpis zostaje, gdy któreś z kont zostanie usunięte.
- Panel nie zmienia ani nie usuwa wpisów; API kasuje starsze niż rok.
- Bez synchronizacji: nie ma wyzwalacza ani tabeli lokalnej w apce.
- Indeks: `createdAt`.
