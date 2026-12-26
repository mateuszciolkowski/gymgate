# exercise_gym_photos

Purpose: One row is a user's own photo of the machine they do an exercise on in one gym (#502, ADR 105).

## Columns

- `userId` — owner of the photo (`users.id`).
- `exerciseId` — the exercise (`exercises.id`).
- `gymId` — the gym the machine stands in (`gyms.id`).
- `image` — JPEG in base64, made small on the device; at most 500 000 characters, checked by the API.
- `updatedAt` — when the photo was last replaced.

## Invariants

- Primary key: `userId`, `exerciseId`, `gymId`, so at most one photo per exercise and gym.
- A photo is private: only its owner reads it. At most 200 per user, checked by the API.
- Deleting the user, the exercise or the gym deletes the photo (`onDelete: Cascade`).
- Not synced: no trigger and no local table in the app.
- Indexes: `exerciseId`, `gymId`.

---

<!-- PL -->

# exercise_gym_photos

Cel: Jeden wiersz to własne zdjęcie maszyny, na której użytkownik robi ćwiczenie na danej siłowni (#502, ADR 105).

## Kolumny

- `userId` — właściciel zdjęcia (`users.id`).
- `exerciseId` — ćwiczenie (`exercises.id`).
- `gymId` — siłownia, w której stoi maszyna (`gyms.id`).
- `image` — JPEG w base64, zmniejszony na urządzeniu; najwyżej 500 000 znaków, pilnuje tego API.
- `updatedAt` — kiedy zdjęcie ostatnio zmieniono.

## Niezmienniki

- Klucz główny: `userId`, `exerciseId`, `gymId`, więc najwyżej jedno zdjęcie na ćwiczenie i siłownię.
- Zdjęcie jest prywatne: czyta je tylko właściciel. Najwyżej 200 na użytkownika, pilnuje tego API.
- Usunięcie użytkownika, ćwiczenia albo siłowni usuwa zdjęcie (`onDelete: Cascade`).
- Bez synchronizacji: nie ma wyzwalacza ani tabeli lokalnej w apce.
- Indeksy: `exerciseId`, `gymId`.
