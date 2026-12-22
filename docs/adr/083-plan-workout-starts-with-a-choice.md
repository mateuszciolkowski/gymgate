---
paths: [frontend/src/features/plans/startFromPlan.ts, mobile/src/features/workouts/startFromPlan.ts, frontend/src/features/workouts/components/workout-detail/WorkoutExerciseList.tsx, mobile/src/features/workouts/WorkoutExerciseList.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutDetailScreen.tsx, mobile/src/features/workouts/WorkoutScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-22
---

# ADR-083 – A Workout From a Plan Starts With a Choice: All at Once or One by One

Supersedes in part: [ADR 076](076-plan-leads-into-the-workout.md) (point 3: the workout starts with the plan's exercises already in it).

## Context

Since ADR 076 every workout from a plan opened with all its exercises. The owner asked for a choice on the empty workout (#457): two buttons, go one by one, or add everything at the start. The two buttons were already in the code, but nobody saw them, because the workout was never empty.

## Decision

1. A workout from a plan starts empty in both clients. The empty workout shows "Dodaj wszystkie (n)" (the filled button) and "Po kolei", with the name of the exercise it starts from.
2. "Dodaj wszystkie" adds the rest of the plan in plan order, as before. "Po kolei" adds the next exercise, with its superset partner, and opens it. After that the "Kolejne z planu" banner adds the next one with one tap, or skips it.
3. The choice is not stored. Whatever is missing from the workout is offered by the banner, so both ways can be mixed.
4. The progress bar counts plan exercises that are not added yet. "Zakończ trening" stays quiet until the whole plan is done or skipped, also one by one.
5. The banner is hidden while the workout is empty: the two buttons say the same.
6. A second quick tap on either button adds nothing.

## Alternatives considered

- Asking in a dialog before the start: one more window on every start, also on the one-tap start from Start.
- Remembering the last choice: saves a tap, but hides the choice the owner asked to see. Can be added later.
- Adding the next exercise by itself after the planned sets: the user may want to skip it or wait for a machine.

## Consequences

- Every start from a plan takes one more tap than under ADR 076.
- **Guardrail:** `startFromPlan.test.ts` in both clients, `WorkoutDetailSuperset.test.tsx`, `workoutFlow.test.tsx`.

---

<!-- PL -->

# ADR-083 – Trening z planu zaczyna się od wyboru: wszystko naraz albo po kolei

Częściowo zastępuje: [ADR 076](076-plan-leads-into-the-workout.md) (punkt 3: trening zaczyna się z ćwiczeniami z planu).

## Kontekst

Od ADR 076 każdy trening z planu otwierał się ze wszystkimi ćwiczeniami. Właściciel poprosił o wybór przy pustym treningu (#457): dwa przyciski, po kolei albo wszystko na start. Oba przyciski były już w kodzie, ale nikt ich nie widział, bo trening nigdy nie był pusty.

## Decyzja

1. Trening z planu zaczyna się pusty w obu klientach. Pusty trening pokazuje „Dodaj wszystkie (n)” (przycisk wypełniony) i „Po kolei” z nazwą ćwiczenia, od którego zaczyna.
2. „Dodaj wszystkie” dodaje resztę planu w jego kolejności, jak dotąd. „Po kolei” dodaje następne ćwiczenie, z parą z superserii, i je otwiera. Potem baner „Kolejne z planu” dodaje następne jednym dotknięciem albo je pomija.
3. Wybór nie jest zapisywany. Baner podpowiada wszystko, czego w treningu brakuje, więc oba sposoby można mieszać.
4. Pasek postępu liczy też ćwiczenia z planu jeszcze niedodane. „Zakończ trening” jest wyciszony, póki cały plan nie jest zrobiony albo pominięty, także przy „Po kolei”.
5. Przy pustym treningu nie ma banera: te same rzeczy mówią dwa przyciski.
6. Drugie szybkie dotknięcie któregokolwiek przycisku nic nie dodaje.

## Rozważane alternatywy

- Pytanie w oknie przed startem: dodatkowe okno przy każdym starcie, także tym jednym dotknięciem z zakładki Start.
- Pamiętanie ostatniego wyboru: oszczędza dotknięcie, ale ukrywa wybór, o który prosił właściciel. Można dodać później.
- Samoczynne dodawanie następnego po zaplanowanych seriach: ktoś może chcieć je pominąć albo poczekać na maszynę.

## Konsekwencje

- Każdy start z planu to jedno dotknięcie więcej niż przy ADR 076.
- **Zabezpieczenie:** `startFromPlan.test.ts` w obu klientach, `WorkoutDetailSuperset.test.tsx`, `workoutFlow.test.tsx`.
