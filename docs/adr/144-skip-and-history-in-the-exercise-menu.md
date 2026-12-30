---
paths: [frontend/src/utils/planChecklist.ts, mobile/src/domain/planNext.ts, frontend/src/features/workouts/components/workout-detail/WorkoutItemHeader.tsx, frontend/src/features/workouts/components/workout-detail/ExerciseHistoryModal.tsx, frontend/src/features/workouts/components/workout-detail/useWorkoutSetHandlers.ts, mobile/src/features/workouts/WorkoutItemHeader.tsx, mobile/src/features/workouts/ExerciseHistoryModal.tsx, mobile/src/features/workouts/WorkoutScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 144 — An Exercise of the Plan Is Skipped, and Its History Is One Tap Away

Adds to: [ADR 023](023-undo-instead-of-confirmation.md), [ADR 076](076-plan-leads-into-the-workout.md).

## Context

Two requests of the owner about the "⋯" menu of an exercise in a workout. It offered only "Usuń ćwiczenie", also for an exercise of the plan (#653), and "Kolejne z planu" then proposed the deleted exercise again at once. The weights lifted at other gyms were visible only in Statystyki, outside the workout (#657).

## Decision

1. **An exercise of the plan without a set has "Pomiń ćwiczenie"** in place of "Usuń ćwiczenie", as a neutral button. It leaves the workout and is remembered as skipped, so it is not proposed again. An alternative counts as the exercise it replaced.
2. **With a set, or outside the plan, the entry stays "Usuń ćwiczenie"**: work already logged is deleted, not skipped.
3. The swipe on a closed card follows the same rule. "Cofnij" works as before, and "Pominięto ćwiczenie" says what happened. A skipped exercise can still be added from the plan's list.
4. **"Zobacz historię" opens a window over the workout**: the last and best set at every gym, then the earlier workouts with their gym, the same cards as in Statystyki. It shows only when the exercise was done before.

## Alternative considered

- Both "Pomiń" and "Usuń" in the menu: two buttons that take the same exercise away, with a difference nobody sees.
- Opening the exercise in Statystyki: it leaves the workout, and the way back is not obvious.

## Consequences

- No change in the backend: skipping uses the existing operation, also offline.
- **Guardrail:** `shared/parity/planNext.json` (`slots`) in both parity suites; `WorkoutFlow.test.tsx`, `ExerciseHistoryModal.test.tsx` (PWA), `workoutFlow.test.tsx` (app).

<!-- PL -->
# ADR 144 — Ćwiczenie z planu się pomija, a jego historia jest o jedno dotknięcie

Uzupełnia: [ADR 023](023-undo-instead-of-confirmation.md), [ADR 076](076-plan-leads-into-the-workout.md).

## Kontekst

Dwie prośby właściciela o menu „⋯” ćwiczenia w treningu. Było w nim tylko „Usuń ćwiczenie”, także dla ćwiczenia z planu (#653), a „Kolejne z planu” od razu proponowało usunięte ćwiczenie ponownie. Ciężary z innych siłowni było widać tylko w Statystykach, poza treningiem (#657).

## Decyzja

1. **Ćwiczenie z planu bez serii ma „Pomiń ćwiczenie”** zamiast „Usuń ćwiczenie”, jako neutralny przycisk. Znika z treningu i zostaje zapamiętane jako pominięte, więc aplikacja nie proponuje go ponownie. Alternatywa liczy się jako ćwiczenie, które zastąpiła.
2. **Z serią albo spoza planu zostaje „Usuń ćwiczenie”**: zapisaną pracę się usuwa, a nie pomija.
3. Przesunięcie zamkniętej karty działa według tej samej zasady. „Cofnij” działa jak dotąd, a „Pominięto ćwiczenie” mówi, co się stało. Pominięte ćwiczenie nadal można dodać z listy planu.
4. **„Zobacz historię” otwiera okno nad treningiem**: ostatnia i najlepsza seria na każdej siłowni, a niżej wcześniejsze treningi z siłownią, te same karty co w Statystykach. Pokazuje się tylko wtedy, gdy ćwiczenie było już robione.

## Rozważana alternatywa

- „Pomiń” i „Usuń” razem w menu: dwa przyciski, które zabierają to samo ćwiczenie, z różnicą, której nikt nie widzi.
- Otwarcie ćwiczenia w Statystykach: wychodzi się z treningu, a droga powrotna nie jest oczywista.

## Konsekwencje

- Bez zmian w backendzie: pomijanie używa istniejącej operacji, także bez internetu.
- **Zabezpieczenie:** `shared/parity/planNext.json` (`slots`) w obu zestawach parity; `WorkoutFlow.test.tsx`, `ExerciseHistoryModal.test.tsx` (PWA), `workoutFlow.test.tsx` (apka).
