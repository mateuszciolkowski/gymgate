---
paths: [frontend/src/features/workouts/components/workout-detail/PlanBanner.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutExerciseList.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutDetailScreen.tsx, frontend/src/utils/nextExercise.ts, mobile/src/features/workouts/PlanBanner.tsx, mobile/src/features/workouts/WorkoutExerciseList.tsx, mobile/src/features/workouts/WorkoutScreen.tsx, mobile/src/domain/nextExercise.ts, shared/parity/nextExercise.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-23
---

# ADR-090 – The Next Plan Exercise Stands Under the One Being Done

Supersedes in part: [ADR 083](083-plan-workout-starts-with-a-choice.md) (point 2: where the "Kolejne z planu" banner stands).

## Context

Going "Po kolei", the highlighted banner with the next exercise stood above the exercise being done and pushed its sets down (#474). The owner saw both layouts side by side and chose the banner below.

## Decision

1. While an exercise of the workout has planned sets left, the banner stands right under the open one, without the highlight. When the open one is finished or none is open, it stands under the first unfinished one (`bannerAfter`).
2. When every exercise in the workout is done, the banner goes to the top with the highlight, and after the last set the screen scrolls to it.
3. A superset pair is not split: the banner stands under its frame.
4. What a tap and "Pomiń" do stays the same.

## Alternative considered

The banner always at the bottom: after the last set the next step would be off the screen.

## Consequences

- With many sets the quiet banner can be below the screen until the exercise is done.
- **Guardrail:** `shared/parity/nextExercise.json` (`banner`) in both parity suites; `WorkoutFlow.test.tsx`, `workoutFlow.test.tsx`.

<!-- PL -->

# ADR-090 – Następne ćwiczenie z planu stoi pod tym, które się robi

Częściowo zastępuje: [ADR 083](083-plan-workout-starts-with-a-choice.md) (punkt 2: gdzie stoi baner „Kolejne z planu”).

## Kontekst

Przy „Po kolei” wyróżniony baner z następnym ćwiczeniem stał nad ćwiczeniem, które się robi, i spychał jego serie w dół (#474). Właściciel zobaczył oba układy obok siebie i wybrał baner pod spodem.

## Decyzja

1. Dopóki jakieś ćwiczenie w treningu ma zaplanowane serie do zrobienia, baner stoi zaraz pod otwartym, bez wyróżnienia. Gdy otwarte jest skończone albo żadne nie jest otwarte, stoi pod pierwszym nieskończonym (`bannerAfter`).
2. Gdy każde ćwiczenie w treningu jest zrobione, baner wraca na górę z wyróżnieniem, a po ostatniej serii ekran do niego przewija.
3. Superseria nie jest rozdzielana: baner stoi pod jej ramką.
4. Stuknięcie i „Pomiń” działają tak samo.

## Rozważana alternatywa

Baner zawsze na dole: po ostatniej serii następny krok byłby poza ekranem.

## Konsekwencje

- Przy wielu seriach spokojny baner może być poniżej ekranu, dopóki ćwiczenie nie jest zrobione.
- **Zabezpieczenie:** `shared/parity/nextExercise.json` (`banner`) w obu zestawach parity; `WorkoutFlow.test.tsx`, `workoutFlow.test.tsx`.
