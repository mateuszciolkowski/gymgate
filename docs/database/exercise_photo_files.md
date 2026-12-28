# exercise_photo_files

Purpose: One row is the file of one exercise photo added in the admin panel (ADR 122). Photos committed to `backend/uploads` have no row here.

## Columns

- `name` — primary key; file name, served as `/uploads/exercise-photos/<name>` and written in `exercise_photos.photoUrl`.
- `exerciseId` — the exercise (`exercises.id`).
- `image` — JPEG in base64, made small on the device; at most 500 000 characters, checked by the API.
- `createdAt` — when the file was added.

## Invariants

- A file never changes: a replaced photo is a new row with a new name, and the old row is deleted.
- Public, like the files in `backend/uploads`: anyone with the address can read it.
- Deleting the exercise deletes its files (`onDelete: Cascade`).
- Not synced: the row of `exercise_photos` is, and holds the address.
- Index: `exerciseId`.

---

<!-- PL -->

# exercise_photo_files

Cel: Jeden wiersz to plik jednego zdjęcia ćwiczenia dodanego w panelu admina (ADR 122). Zdjęcia z `backend/uploads` nie mają tu wiersza.

## Kolumny

- `name` — klucz główny; nazwa pliku, podawanego jako `/uploads/exercise-photos/<name>` i zapisanego w `exercise_photos.photoUrl`.
- `exerciseId` — ćwiczenie (`exercises.id`).
- `image` — JPEG w base64, zmniejszony na urządzeniu; najwyżej 500 000 znaków, pilnuje tego API.
- `createdAt` — kiedy plik dodano.

## Niezmienniki

- Plik nigdy się nie zmienia: zastąpione zdjęcie to nowy wiersz z nową nazwą, a stary jest usuwany.
- Publiczny, tak jak pliki w `backend/uploads`: przeczyta go każdy, kto zna adres.
- Usunięcie ćwiczenia usuwa jego pliki (`onDelete: Cascade`).
- Bez synchronizacji: synchronizuje się wiersz `exercise_photos`, który trzyma adres.
- Indeks: `exerciseId`.
