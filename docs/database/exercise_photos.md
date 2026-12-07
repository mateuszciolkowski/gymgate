# exercise_photos

Purpose: One row is one photo of an exercise at one stage of the movement. Created through the exercise API together with the exercise, or by `backend/scripts/exercise-photos.ts`.

## Columns

- `id` — primary key (UUID).
- `exerciseId` — the exercise (`exercises.id`).
- `photoStage` — `PhotoStage`: `START`, `MIDDLE` or `END`.
- `photoUrl` — URL or local path of the image.
- `createdAt` — when the row was created.

## Invariants

- Deleting the exercise deletes its photos (`onDelete: Cascade`).
- One photo per stage of an exercise is expected, but not enforced: there is no unique index on `exerciseId` and `photoStage`.
- Every insert, update and delete is written to `sync_changes` by a trigger.

---

<!-- PL -->

# exercise_photos

Cel: Jeden wiersz to jedno zdjęcie ćwiczenia w jednej fazie ruchu. Powstaje przez API ćwiczeń razem z ćwiczeniem albo przez `backend/scripts/exercise-photos.ts`.

## Kolumny

- `id` — klucz główny (UUID).
- `exerciseId` — ćwiczenie (`exercises.id`).
- `photoStage` — `PhotoStage`: `START`, `MIDDLE` albo `END`.
- `photoUrl` — adres URL albo lokalna ścieżka obrazu.
- `createdAt` — kiedy wiersz został utworzony.

## Niezmienniki

- Usunięcie ćwiczenia usuwa jego zdjęcia (`onDelete: Cascade`).
- Oczekiwane jest jedno zdjęcie na fazę ćwiczenia, ale nic tego nie wymusza: nie ma indeksu unikalnego na `exerciseId` i `photoStage`.
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
