---
paths: [frontend/src/utils/workoutDates.ts, frontend/src/utils/planDays.ts, frontend/src/features/plans/components/PlanFormScreen.tsx, frontend/src/features/plans/components/PlanWorkspace.tsx, frontend/src/features/workouts/components/WorkoutFormModal.tsx, mobile/src/domain/workoutDates.ts, mobile/src/domain/planDays.ts, mobile/src/features/plans/PlanFormScreen.tsx, mobile/src/features/workouts/NewWorkoutSheet.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-02
---

# ADR 178 — A Plan Has One Name; a Workout Is Called After the Day

Supersedes [ADR 024](024-two-plan-names.md).

## Context

The short name ("Skrót") was there so that a workout is not called "FBW Mężczyzna - Trening A". Since plans have days ([ADR 065](065-plans-with-days.md)) the name of the day does this, and the form asked for one thing twice. The owner decided on 2027-01-02 to remove the short name altogether.

## Decision

- **No short name in either client:** no field in the form or the planner, not on the card, not in the search.
- **While training** a day of a plan is called by its own name ("Trening A"), a plan without days by its name. This names the workout and titles the plan window.
- **Choosing:** in "Nowy trening" the day is large and the full name "Siła - Trening A" is below it; quick start rows on Start show the full name.
- **The column and the API stay.** Installed builds still read and send `shortName`; the new clients do not send it, so a saved one is kept and not shown.

## Alternative considered

- The field only in plans without days: one more rule to explain, for a name the plan already has.
- Dropping the column: installed app builds cannot be force-updated.

## Consequences

- Workouts that exist keep their names. In the history two plans can both have a "Trening A"; the workout still links to its plan.
- A change of a short name made before stays in "Historia zmian", which is a record of the past.
- **Guardrail:** `nextWorkoutName` in `shared/parity/workoutDates.json`, `startFromPlan.test.ts`, `newWorkoutSheet.test.tsx`, `PlansScreen.test.tsx`.

---

<!-- PL -->

# ADR 178 — Plan ma jedną nazwę, a trening nazywa się jak dzień

Zastępuje [ADR 024](024-two-plan-names.md).

## Kontekst

Skrót był po to, żeby trening nie nazywał się „FBW Mężczyzna - Trening A”. Odkąd plany mają dni ([ADR 065](065-plans-with-days.md)), robi to nazwa dnia, a formularz pytał dwa razy o to samo. 2027-01-02 właściciel postanowił usunąć skrót całkowicie.

## Decyzja

- **Skrótu nie ma w żadnym kliencie:** ani pola w formularzu i planerze, ani na karcie, ani w wyszukiwarce.
- **Na treningu** dzień planu nazywa się po swojemu („Trening A”), a plan bez dni swoją nazwą. Tak nazywa się trening i okno planu.
- **Wybieranie:** w „Nowy trening” dzień jest dużym tekstem, a pod nim pełna nazwa „Siła - Trening A”; szybki start na Starcie pokazuje pełną nazwę.
- **Kolumna i API zostają.** Zainstalowane wersje dalej czytają i wysyłają `shortName`; nowe klienty go nie wysyłają, więc zapisany zostaje i się nie pokazuje.

## Rozważana alternatywa

- Pole tylko w planach bez dni: dodatkowa zasada do tłumaczenia, dla nazwy, którą plan już ma.
- Usunięcie kolumny: zainstalowanych apek nie da się zmusić do aktualizacji.

## Konsekwencje

- Istniejące treningi zachowują nazwy. W historii dwa plany mogą mieć „Trening A”; trening dalej wskazuje swój plan.
- Zmiana skrótu zrobiona wcześniej zostaje w „Historii zmian”, bo to zapis przeszłości.
- **Zabezpieczenie:** `nextWorkoutName` w `shared/parity/workoutDates.json`, `startFromPlan.test.ts`, `newWorkoutSheet.test.tsx`, `PlansScreen.test.tsx`.
