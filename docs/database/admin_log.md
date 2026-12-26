# admin_log

Purpose: One row is one thing an admin did in the admin panel (#419, ADR 107).

## Columns

- `id` — UUID.
- `adminUserId` — who did it (`users.id`, no foreign key).
- `subjectUserId` — whose account it was (`users.id`, no foreign key).
- `action` — `OPENED` = looked at the person's plans and workouts; `PLAN_CREATED`, `PLAN_UPDATED`, `PLAN_ACTIVATED`, `PLAN_DELETED` = changed a plan (ADR 108).
- `details` — `{ planName, before, after }` of a plan change: its days with their exercises. NULL for `OPENED` and after the person's account is deleted.
- `createdAt` — when.

## Invariants

- No foreign keys on purpose: an entry stays when either account is deleted.
- A plan change and its entry are written in one transaction.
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
- `action` — `OPENED` = obejrzał plany i treningi tej osoby; `PLAN_CREATED`, `PLAN_UPDATED`, `PLAN_ACTIVATED`, `PLAN_DELETED` = zmienił plan (ADR 108).
- `details` — `{ planName, before, after }` zmiany planu: jego dni z ćwiczeniami. NULL dla `OPENED` i po usunięciu konta tej osoby.
- `createdAt` — kiedy.

## Niezmienniki

- Celowo bez kluczy obcych: wpis zostaje, gdy któreś z kont zostanie usunięte.
- Zmiana planu i jej wpis zapisują się w jednej transakcji.
- Panel nie zmienia ani nie usuwa wpisów; API kasuje starsze niż rok.
- Bez synchronizacji: nie ma wyzwalacza ani tabeli lokalnej w apce.
- Indeks: `createdAt`.
