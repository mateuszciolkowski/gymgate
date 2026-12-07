# user_favorite_plans

Purpose: One row marks one plan as a favourite of one user. Written by the plan API or by sync push.

## Columns

- `id` — primary key (UUID).
- `userId` — the user (`users.id`).
- `planId` — the plan (`workout_plans.id`).
- `createdAt` — when the plan was marked as a favourite.

## Invariants

- `userId` with `planId` is unique (unique index).
- Deleted together with the user or with the plan (`onDelete: Cascade`).
- Every insert, update and delete is written to `sync_changes` by a trigger.

---

<!-- PL -->

# user_favorite_plans

Cel: Jeden wiersz oznacza jeden plan jako ulubiony jednego użytkownika. Zapisuje go API planów albo sync push.

## Kolumny

- `id` — klucz główny (UUID).
- `userId` — użytkownik (`users.id`).
- `planId` — plan (`workout_plans.id`).
- `createdAt` — kiedy plan został oznaczony jako ulubiony.

## Niezmienniki

- `userId` razem z `planId` jest unikalne (indeks unikalny).
- Usuwane razem z użytkownikiem albo z planem (`onDelete: Cascade`).
- Każde dodanie, zmianę i usunięcie wyzwalacz zapisuje do `sync_changes`.
