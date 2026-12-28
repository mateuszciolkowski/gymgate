# exercise_photos

Purpose: One row is one photo of an exercise at one stage of the movement. Created through the exercise API together with the exercise, by `backend/scripts/exercise-photos.ts`, or in the admin panel (ADR 122).

## Columns

- `id` — primary key (UUID).
- `exerciseId` — the exercise (`exercises.id`).
- `photoStage` — `PhotoStage`: `START`, `MIDDLE` or `END`.
- `photoUrl` — URL or local path of the image; the file is in `backend/uploads` or, added in the panel, in `exercise_photo_files`.
- `createdAt` — when the row was created.

## Invariants

- Deleting the exercise deletes its photos (`onDelete: Cascade`).
- One photo per stage of an exercise is expected, but not enforced: there is no unique index on `exerciseId` and `photoStage`.
- Every insert, update and delete is written to `sync_changes` by a trigger.

---

<!-- PL -->

# exercise_photos

Cel: Jeden wiersz to jedno zdjęcie ćwiczenia w jednej fazie ruchu. Powstaje przez API ćwiczeń razem z ćwiczeniem przez `backend/scripts/exercise-photos.ts` albo w panelu admina (ADR 122).

## Kolumny

- `id` — klucz główny (UUID).
- `exerciseId` — ćwiczenie (`exercises.id`).
- `photoStage` — `PhotoStage`: `START`, `MIDDLE` albo `END`.
- `photoUrl` — adres URL albo lokalna ścieżka obrazu; plik leży w `backend/uploads` albo, dodany w panelu, w `exercise_photo_files`.
- `createdAt` — kiedy wiersz został utworzony.

## Niezmienniki

- Usunięcie ćwiczenia usuwa jego zdjęcia (`onDelete: Cascade`).
- Oczekiwane jest jedno zdjęcie na fazę ćwiczenia, ale nic tego nie wymusza: nie ma indeksu unikalnego na `exerciseId` i `photoStage`.
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
