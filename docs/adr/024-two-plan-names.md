---
paths: [frontend/src/utils/workoutDates.ts, frontend/src/features/workouts/components/WorkoutFormModal.tsx, frontend/src/features/plans/components/PlansScreen.tsx, frontend/src/features/plans/components/PlanFormScreen.tsx, mobile/src/domain/workoutDates.ts, mobile/src/domain/planList.ts, mobile/src/features/workouts/NewWorkoutSheet.tsx, mobile/src/features/plans/PlansScreen.tsx, mobile/src/features/plans/PlanFormScreen.tsx]
owner: @mateuszciolkowski
status: superseded
date: 2026-12-13
---

# ADR-024 – A Plan Keeps Two Names: the Short One for Training, the Full One for Choosing

## Context

A plan has a full and a short name, and nothing said which one is shown where (#172). The issue proposed one name. On 2026-12-13 the owner decided to keep both: the short one is the label that is displayed, the full one is more general.

## Decision

- **While training:** the short name. It names the workout, so it is also in the history, and it titles the plan window in a workout.
- **Choosing and managing plans:** the full name titles the card in Plany; the short one is beside it. The search finds a plan by either.
- **"Nowy trening":** the short name is large and the full name is below it, because built-in plans share short names ("FBW Trening A").
- **No short name:** the full name is used everywhere (`planLabel`). Before, such a plan started a workout without a name.

## Alternative considered

- One name, as the issue proposed: rejected by the owner.

## Consequences

- Workouts that already exist keep their names; the API and the data do not change.
- **Guardrail:** `nextWorkoutName` in `shared/parity/workoutDates.json`, `PlansScreen.test.tsx`, `planList.test.ts`.

---

<!-- PL -->

# ADR-024 – Plan ma dwie nazwy: skrót na trening, pełną do wybierania

## Kontekst

Plan ma pełną nazwę i skrót, a nic nie mówiło, którą gdzie pokazywać (#172). Zgłoszenie proponowało jedną nazwę. 2026-12-13 właściciel postanowił zostawić obie: krótka to skrót, który się wyświetla, długa jest ogólniejsza.

## Decyzja

- **Na treningu:** skrót. Nazywa trening, więc jest też w historii, i jest tytułem okna planu w treningu.
- **Wybieranie i porządkowanie planów:** pełna nazwa jest tytułem karty w Planach, skrót jest obok. Wyszukiwarka znajduje plan po obu.
- **„Nowy trening”:** skrót dużym tekstem, pod nim pełna nazwa, bo gotowe plany mają te same skróty („FBW Trening A”).
- **Bez skrótu:** wszędzie pełna nazwa (`planLabel`). Wcześniej taki plan zaczynał trening bez nazwy.

## Rozważana alternatywa

- Jedna nazwa, jak w zgłoszeniu: właściciel odrzucił.

## Konsekwencje

- Istniejące treningi zachowują nazwy; API i dane się nie zmieniają.
- **Zabezpieczenie:** `nextWorkoutName` w `shared/parity/workoutDates.json`, `PlansScreen.test.tsx`, `planList.test.ts`.
