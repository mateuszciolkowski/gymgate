---
paths: [frontend/src/components/ui/ConfirmModal.tsx, frontend/src/features/workouts/components/workout-detail/useUndoableSetDelete.ts, frontend/src/features/workouts/components/workout-detail/useWorkoutSetHandlers.ts, frontend/src/features/plans/components/PlansScreen.tsx, mobile/src/ui/ConfirmModal.tsx, mobile/src/features/workouts/useUndoableSetDelete.ts, mobile/src/features/workouts/WorkoutScreen.tsx, mobile/src/features/plans/PlansScreen.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-13
---

# ADR-023 – Deleting Is Undone, Not Confirmed, Except for a Whole Workout

## Context

ADR 014 kept a question on the bin buttons while a swipe offered "Cofnij", so a set had both, and the PWA asked with the browser's own dialog (#201). On 2026-12-13 the owner chose "Cofnij" for sets, exercises in a workout and plans, and a question in the app's style for a whole workout.

## Decision

- The bin button of a set, of an exercise in a workout and of a plan deletes at once, like the swipe. The toast offers "Cofnij" for 5 s; the delete is written afterwards (`useUndoableSetDelete`).
- Deleting a whole workout still asks, in `ConfirmModal`. So does deleting an own exercise, because it also disappears from the history.
- This supersedes the point of ADR 014 that the bin button asks for confirmation. Swiping follows ADR 015 and 016.

## Alternative considered

- Undo for a whole workout too: the owner preferred a question before losing a session.

## Consequences

- A plan deleted less than 5 s before the app is killed stays, as sets already do.
- A delete that still waits when its workout is deleted is dropped, it goes with the workout.
- **Guardrail:** `SwipeDeleteSets.test.tsx`, `PlansScreen.test.tsx`, `ConfirmModal.test.tsx` (PWA), `swipeDeleteSets.test.tsx`, `plans.test.tsx` (app).

---

<!-- PL -->

# ADR-023 – Usunięcie można cofnąć zamiast potwierdzać, poza całym treningiem

## Kontekst

ADR 014 zostawił pytanie przy przyciskach kosza, a przesunięcie dawało „Cofnij”, więc seria miała jedno i drugie, a PWA pytała oknem przeglądarki (#201). 2026-12-13 właściciel wybrał „Cofnij” dla serii, ćwiczeń w treningu i planów oraz pytanie w stylu aplikacji dla całego treningu.

## Decyzja

- Przycisk kosza przy serii, ćwiczeniu w treningu i planie usuwa od razu, jak przesunięcie. Pasek daje „Cofnij” przez 5 s; usunięcie zapisuje się potem (`useUndoableSetDelete`).
- Usunięcie całego treningu nadal pyta, w `ConfirmModal`. Tak samo usunięcie własnego ćwiczenia, bo znika ono też z historii.
- Zastępuje to punkt ADR 014 o potwierdzaniu przyciskiem kosza. Przesuwanie działa według ADR 015 i 016.

## Rozważana alternatywa

- Cofanie także przy całym treningu: właściciel wolał pytanie przed utratą sesji.

## Konsekwencje

- Plan usunięty mniej niż 5 s przed zabiciem aplikacji zostaje, tak jak dziś serie.
- Usunięcie, które jeszcze czeka, gdy usuwany jest jego trening, przepada, bo znika z treningiem.
- **Zabezpieczenie:** `SwipeDeleteSets.test.tsx`, `PlansScreen.test.tsx`, `ConfirmModal.test.tsx` (PWA), `swipeDeleteSets.test.tsx`, `plans.test.tsx` (apka).
