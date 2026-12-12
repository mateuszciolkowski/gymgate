---
paths: [frontend/src/features/workouts/components/workout-detail/**, frontend/src/contexts/data/useWorkoutExerciseActions.ts, frontend/src/contexts/data/useWorkoutSetActions.ts, frontend/src/types/workout.ts]
owner: "@mateuszciolkowski"
date: 2026-12-12
---

# PWA UI state keyed by a temp id is lost when sync swaps the id

## Symptom

#223 (iPhone, PWA, "sometimes"): the exercise expanded in a workout while adding sets suddenly collapsed. It could not be reproduced on a fast local backend.

## Root cause

The PWA creates workout items and sets optimistically with `temp_item_*` / `temp_set_*` ids. Later the id becomes the server id: right after the POST, when the sync queue flushes, or on a server refresh. The expanded card (`expandedItemId === item.id`) and the React `key`s of cards and set rows used `id`. When the id changed, the card stopped matching and collapsed, and rows remounted and lost local state (an open set editor). On a slow gym connection the swap comes seconds later, which is why it happened only "sometimes". The app does not have this: it creates client UUIDs that never change.

## Fix

The optimistic item and set carry `clientId` = their temp id. The API stores it and returns it, so a refreshed row keeps it too. UI state and keys use `clientKey(row) = row.clientId ?? row.id` (`frontend/src/types/workout.ts`). Ceiling: rows created by the app have no temp id, so their `clientKey` is the server id; that id is stable, so this is fine.

The same holds for a deferred delete (the 5 s undo window, ADR 014): it may run after the swap with the temp id. `removeExerciseFromWorkout` and `deleteSet` now match both the given id and `getRealId(id)` in local state, and `withoutPendingSet` matches `id` or `clientId`; before, the exercise was deleted on the server but stayed on screen as an invisible gap.

## How to detect next time

`WorkoutExerciseList.test.tsx` rerenders a card and a set with a new `id` and the same `clientId`, and expects them to stay expanded or open. Any new UI state about a PWA row (selection, open editor, scroll anchor) should use `clientKey`, not `id`.

---

<!-- PL -->

# Stan UI w PWA trzymany po tymczasowym id ginie, gdy synchronizacja podmienia id

## Objaw

#223 (iPhone, PWA, „czasem”): ćwiczenie rozwinięte w treningu podczas dodawania serii nagle się zwijało. Na szybkim lokalnym backendzie nie dawało się tego odtworzyć.

## Przyczyna

PWA tworzy ćwiczenia w treningu i serie optymistycznie, z id `temp_item_*` / `temp_set_*`. Później id zmienia się na id z serwera: zaraz po POST, przy opróżnianiu kolejki synchronizacji albo przy odświeżeniu danych z serwera. Rozwinięta karta (`expandedItemId === item.id`) oraz `key` kart i wierszy serii używały `id`. Gdy id się zmieniało, karta przestawała pasować i się zwijała, a wiersze montowały się od nowa i traciły stan lokalny (otwarty edytor serii). Przy słabym zasięgu na siłowni podmiana przychodzi po kilku sekundach, dlatego działo się to tylko „czasem”. Aplikacja tego nie ma: tworzy UUID po stronie klienta, które się nie zmieniają.

## Poprawka

Optymistyczne ćwiczenie i seria mają `clientId` równe ich tymczasowemu id. API je zapisuje i zwraca, więc odświeżony wiersz też je ma. Stan UI i klucze używają `clientKey(row) = row.clientId ?? row.id` (`frontend/src/types/workout.ts`). Ograniczenie: wiersze utworzone w aplikacji nie mają tymczasowego id, więc ich `clientKey` to id z serwera; to id jest stałe, więc to nie przeszkadza.

To samo dotyczy odroczonego usunięcia (5 s okna „Cofnij”, ADR 014): może się wykonać po podmianie, z tymczasowym id. `removeExerciseFromWorkout` i `deleteSet` dopasowują teraz w stanie lokalnym i podane id, i `getRealId(id)`, a `withoutPendingSet` dopasowuje `id` albo `clientId`; wcześniej ćwiczenie znikało na serwerze, ale zostawało na ekranie jako niewidoczna przerwa.

## Jak wykryć następnym razem

`WorkoutExerciseList.test.tsx` renderuje kartę i serię ponownie z nowym `id` i tym samym `clientId` i oczekuje, że zostaną rozwinięte lub otwarte. Każdy nowy stan UI dotyczący wiersza w PWA (zaznaczenie, otwarty edytor, kotwica przewijania) powinien używać `clientKey`, a nie `id`.
