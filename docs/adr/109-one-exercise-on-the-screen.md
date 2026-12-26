---
paths: [frontend/src/features/workouts/components/workout-detail/WorkoutExerciseTabs.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutExerciseList.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutDetailScreen.tsx, frontend/src/utils/nextExercise.ts, mobile/src/features/workouts/WorkoutExerciseTabs.tsx, mobile/src/features/workouts/WorkoutExerciseList.tsx, mobile/src/features/workouts/WorkoutScreen.tsx, mobile/src/domain/nextExercise.ts, shared/parity/nextExercise.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-109 – A Workout in Progress Shows One Exercise, the Others Are Tabs

Supersedes in part: [ADR 080](080-current-exercise-stands-out.md) (points 1, 2 and 5 for a workout in progress: closed exercises as rows, deleting by swipe, the progress bar) and [ADR 090](090-next-plan-exercise-under-the-current-one.md) (point 1: the banner under the first unfinished exercise).

## Context

The exercises of a workout stood one under another. The owner asked for screens to switch between at the top instead of a list.

## Decision

1. Under the bar with the timer there is a row of tabs, one per exercise: number, name and how many of its planned sets are done. It scrolls sideways and keeps the current one in view. It replaces the progress bar.
2. Only the chosen exercise is on the screen. The first unfinished one is chosen on entering, the next one after the planned sets (ADR 076). It cannot be closed. Its tab has the accent on the frame and number, a done one "✓" and a muted name; each has one dash per planned set.
3. A superset pair shares one tab ("4–5 Superseria") and one screen, because its sets alternate. Its exercises have plain numbers there; the letters A1 and A2 stay in plans and finished workouts.
4. Under the exercise two buttons name the one before and the one after it, within the thumb's reach. Each keeps its half of the row; "Następne" stands out once the exercise on the screen is done. They scroll clear of the rest countdown.
5. An exercise is deleted from "⋯". When the one on the screen is deleted, the first unfinished one shows.
6. The "Kolejne z planu" banner stands under the exercise on the screen, on top once all are done.
7. A finished workout, and a workout beside the history on a computer (ADR 095), stay a list.

## Alternatives considered

- Numbers only: all fit without scrolling, but do not say what comes next.
- Swiping between exercises: a sideways swipe already deletes a set (ADR 015).

## Consequences

- The other exercises stay mounted out of sight, so an unsaved note survives switching.
- Swiping deletes an exercise only inside a pair or in the editing of a finished workout.
- **Guardrail:** `shared/parity/nextExercise.json` (`current`, `banner`) in both parity suites; `WorkoutFlow.test.tsx` (PWA), `workoutFlow.test.tsx` and `supersets.test.tsx` (app).

---

<!-- PL -->

# ADR-109 – Trening w toku pokazuje jedno ćwiczenie, pozostałe są zakładkami

Częściowo zastępuje: [ADR 080](080-current-exercise-stands-out.md) (punkty 1, 2 i 5 dla treningu w toku: zwinięte ćwiczenia jako wiersze, usuwanie przesunięciem, pasek postępu) i [ADR 090](090-next-plan-exercise-under-the-current-one.md) (punkt 1: baner pod pierwszym niezrobionym ćwiczeniem).

## Kontekst

Ćwiczenia w treningu stały jedno pod drugim. Właściciel poprosił o ekrany przełączane na górze zamiast listy.

## Decyzja

1. Pod paskiem z czasem jest rząd zakładek, po jednej na ćwiczenie: numer, nazwa i ile zaplanowanych serii jest zrobionych. Przewija się na boki i trzyma bieżące ćwiczenie w widoku. Zastępuje pasek postępu.
2. Na ekranie jest tylko wybrane ćwiczenie. Na wejściu wybiera się pierwsze niezrobione, a po zaplanowanych seriach następne (ADR 076). Nie da się go zwinąć. Jego zakładka ma ramkę i numer w kolorze motywu, zrobiona „✓” i przygaszoną nazwę; każda ma jedną kreskę na zaplanowaną serię.
3. Para superserii ma jedną zakładkę („4–5 Superseria”) i jeden ekran, bo jej serie robi się na zmianę. Jej ćwiczenia mają tam zwykłe numery; litery A1 i A2 zostają w planach i zakończonych treningach.
4. Pod ćwiczeniem dwa przyciski nazywają poprzednie i następne, w zasięgu kciuka. Każdy ma stałą połowę rzędu; „Następne” wyróżnia się, gdy ćwiczenie na ekranie jest zrobione. Licznik przerwy ich nie zasłania po przewinięciu.
5. Ćwiczenie usuwa się z „⋯”. Po usunięciu tego z ekranu pokazuje się pierwsze niezrobione.
6. Baner „Kolejne z planu” stoi pod ćwiczeniem z ekranu, a gdy wszystkie są zrobione, na górze.
7. Zakończony trening oraz trening obok historii na komputerze (ADR 095) zostają listą.

## Rozważane alternatywy

- Same numery: wszystkie mieszczą się bez przewijania, ale nie mówią, co będzie dalej.
- Przesuwanie między ćwiczeniami: przesunięcie w bok już usuwa serię (ADR 015).

## Konsekwencje

- Pozostałe ćwiczenia są nadal zamontowane poza widokiem, więc niezapisana notatka przetrwa przełączenie.
- Przesunięcie usuwa ćwiczenie tylko w parze albo przy edycji zakończonego treningu.
- **Zabezpieczenie:** `shared/parity/nextExercise.json` (`current`, `banner`) w obu zestawach parity; `WorkoutFlow.test.tsx` (PWA), `workoutFlow.test.tsx` i `supersets.test.tsx` (apka).
