---
paths: [frontend/src/features/workouts/components/workout-detail/useWorkoutCompletion.ts, mobile/src/features/workouts/useWorkoutCompletion.ts, frontend/src/utils/nextExercise.ts, mobile/src/domain/nextExercise.ts, shared/parity/nextExercise.json, backend/src/modules/sync/sync.service.ts, backend/src/modules/workout/workout.service.ts]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-23
---

# ADR-089 – Finishing Asks When Something of the Plan Is Left, and Can Be Undone

## Context

One tap on "Zakończ trening" finished the workout, also with half of the plan still to do, and nothing in the app led back. The review of 2026-12-22 (#472) proposed a question and a way back; the owner agreed.

## Decision

1. A workout from a plan with planned exercises or sets left asks "Zakończyć trening?" and says what is left ("Do końca planu: 1 ćwiczenie i 2 serie."). `finishQuestion` counts it. Skipped exercises do not count.
2. No question when all is done, for a workout without a plan, or when the "Ćwiczenia bez serii" sheet shows: one question at most.
3. The summary has "Wróć do treningu". It makes the workout `DRAFT` again and the one in progress, and its exercises leave the stats until it is finished again.
4. The PWA sends the existing `PATCH /api/workouts/{id}` with `status: DRAFT`; the app sends a new sync operation, `workout.reopen`. The change is additive.

## Alternative considered

Reopening any finished workout from the history: old workouts can already be corrected there without reopening, and a workout from last week in progress would count its time from last week.

## Consequences

- The server must be released before an app build that sends `workout.reopen`.
- Notes kept for next time stay after going back; finishing again overwrites them.
- **Guardrail:** `shared/parity/nextExercise.json` (`finish`) in both parity suites; `useWorkoutCompletion.test.ts`, `workoutFlow.test.tsx`, `sync-push.itest.ts`; process `workout`, diagram `stage-reopen`.

<!-- PL -->

# ADR-089 – Zakończenie pyta, gdy z planu coś zostało, i da się je cofnąć

## Kontekst

Jedno stuknięcie „Zakończ trening” kończyło trening, także z połową planu do zrobienia, i nic w aplikacji nie prowadziło z powrotem. Przegląd z 2026-12-22 (#472) zaproponował pytanie i drogę powrotną; właściciel się zgodził.

## Decyzja

1. Trening z planu, w którym zostały zaplanowane ćwiczenia albo serie, pyta „Zakończyć trening?” i mówi, co zostało („Do końca planu: 1 ćwiczenie i 2 serie.”). Liczy to `finishQuestion`. Pominięte ćwiczenia się nie liczą.
2. Bez pytania, gdy wszystko jest zrobione, gdy trening nie ma planu albo gdy pokazuje się okno „Ćwiczenia bez serii”: najwyżej jedno pytanie.
3. Podsumowanie ma „Wróć do treningu”. Trening znów jest `DRAFT` i trwa, a jego ćwiczenia wypadają ze statystyk do ponownego zakończenia.
4. PWA wysyła istniejące `PATCH /api/workouts/{id}` ze `status: DRAFT`; apka wysyła nową operację synchronizacji `workout.reopen`. Zmiana tylko dodaje.

## Rozważana alternatywa

Wznawianie dowolnego zakończonego treningu z historii: stare treningi można tam już poprawiać bez wznawiania, a trwający trening sprzed tygodnia liczyłby czas od zeszłego tygodnia.

## Konsekwencje

- Serwer trzeba wydać przed wersją apki, która wysyła `workout.reopen`.
- Notatki odłożone na następny raz zostają po powrocie; ponowne zakończenie je nadpisuje.
- **Zabezpieczenie:** `shared/parity/nextExercise.json` (`finish`) w obu zestawach parity; `useWorkoutCompletion.test.ts`, `workoutFlow.test.tsx`, `sync-push.itest.ts`; proces `workout`, diagram `stage-reopen`.
