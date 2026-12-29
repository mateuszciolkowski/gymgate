# exercise_user_stats

Purpose: One row is the cached statistics of one user for one exercise. Written only by the full rebuild from completed workouts (`rebuildExerciseStatsFromCompletedWorkouts`).

## Columns

- `id` — primary key (UUID).
- `userId` — owner (`users.id`).
- `exerciseId` — the exercise (`exercises.id`).
- `maxWeight` — highest weight ever lifted, `Decimal(6, 2)`.
- `maxWeightReps` — repetitions done at `maxWeight`.
- `maxWeightDate` — date of the workout with `maxWeight`.
- `lastWeight` — weight from the last `COMPLETED` workout.
- `lastReps` — repetitions from the last `COMPLETED` workout.
- `lastWorkoutDate` — date of the last `COMPLETED` workout with this exercise.
- `totalWorkouts` — number of `COMPLETED` workouts with this exercise; default 1.
- `lastNote` — note from the last workout with this exercise.
- `createdAt` — when the row was created.
- `updatedAt` — when the row was last changed; set by Prisma.

## Invariants

- `userId` with `exerciseId` is unique (unique index).
- Never updated incrementally: rebuilt in full after a workout is completed or deleted, or a set of a completed workout is edited (`docs/adr/005-stats-rebuild.md`): application code.
- Timed sets (ADR 128) give no weight or repetitions; `totalWorkouts` and `lastWorkoutDate` count their workouts. With only timed sets the weights and repetitions are 0.
- Deleted together with the user or with the exercise (`onDelete: Cascade`).
- Not in the sync log: the table has no trigger; the native app computes the same numbers locally (`mobile/src/domain/stats.ts`).

---

<!-- PL -->

# exercise_user_stats

Cel: Jeden wiersz to zapamiętane statystyki jednego użytkownika dla jednego ćwiczenia. Zapisuje je wyłącznie pełna przebudowa z zakończonych treningów (`rebuildExerciseStatsFromCompletedWorkouts`).

## Kolumny

- `id` — klucz główny (UUID).
- `userId` — właściciel (`users.id`).
- `exerciseId` — ćwiczenie (`exercises.id`).
- `maxWeight` — największy podniesiony ciężar, `Decimal(6, 2)`.
- `maxWeightReps` — powtórzenia wykonane z `maxWeight`.
- `maxWeightDate` — data treningu z `maxWeight`.
- `lastWeight` — ciężar z ostatniego treningu `COMPLETED`.
- `lastReps` — powtórzenia z ostatniego treningu `COMPLETED`.
- `lastWorkoutDate` — data ostatniego treningu `COMPLETED` z tym ćwiczeniem.
- `totalWorkouts` — liczba treningów `COMPLETED` z tym ćwiczeniem; domyślnie 1.
- `lastNote` — notatka z ostatniego treningu z tym ćwiczeniem.
- `createdAt` — kiedy wiersz został utworzony.
- `updatedAt` — kiedy wiersz został ostatnio zmieniony; ustawia Prisma.

## Niezmienniki

- `userId` razem z `exerciseId` jest unikalne (indeks unikalny).
- Nigdy nie jest aktualizowana przyrostowo: przebudowywana w całości po zakończeniu albo usunięciu treningu, albo po edycji serii w zakończonym treningu (`docs/adr/005-stats-rebuild.md`): kod aplikacji.
- Serie na czas (ADR 128) nie dają ciężaru ani powtórzeń; `totalWorkouts` i `lastWorkoutDate` liczą ich treningi. Przy samych seriach na czas ciężary i powtórzenia to 0.
- Usuwane razem z użytkownikiem albo z ćwiczeniem (`onDelete: Cascade`).
- Nie trafia do sync logu: tabela nie ma wyzwalacza; aplikacja natywna liczy te same wartości lokalnie (`mobile/src/domain/stats.ts`).
