---
paths: [frontend/src/features/workouts/components/HomeScreen.tsx, frontend/src/features/workouts/components/TodayPlan.tsx, mobile/src/features/workouts/HomeScreen.tsx, mobile/src/features/workouts/TodayPlan.tsx, shared/parity/workoutDates.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-25
---

# ADR-098 – Nothing Is Offered After Today's Workout

Supersedes in part: [ADR 076](076-plan-leads-into-the-workout.md) (point 1: Start always shows the recommended day with the filled button).

## Context

Right after a finished workout Start said "Dziś: <next day>" with a big start button, as if a second workout was due the same day (#526).

## Decision

1. When a finished workout has today's local date, from a plan or not, Start shows "Trening zrobiony" and, with an active plan, "Następnym razem: <day>". There is no start button and no quick start.
2. A workout in progress still comes first.
3. "Trenuj" and the plan screens still start a workout for those who want another one. There the recommended day is called "Następny" instead of "Dziś".
4. At local midnight the recommended day is offered again.

## Alternative considered

- Keeping the button but quieter: it would still offer a workout, which is what the report was about.

## Consequences

- A second workout on the same day takes one tap more.
- **Guardrail:** `trainedToday` in `shared/parity/workoutDates.json`, `HomeScreen.test.tsx` in both clients.

<!-- PL -->

# ADR-098 – Po dzisiejszym treningu nic nie jest proponowane

Częściowo zastępuje: [ADR 076](076-plan-leads-into-the-workout.md) (punkt 1: Start zawsze pokazuje zalecany dzień z wypełnionym przyciskiem).

## Kontekst

Zaraz po ukończonym treningu Start pisał „Dziś: <następny dzień>” z dużym przyciskiem, jakby tego samego dnia czekał drugi trening (#526).

## Decyzja

1. Gdy ukończony trening ma dzisiejszą datę lokalną, z planu albo nie, Start pokazuje „Trening zrobiony”, a przy aktywnym planie „Następnym razem: <dzień>”. Nie ma przycisku startu ani szybkiego startu.
2. Trwający trening dalej jest pierwszy.
3. „Trenuj” i ekrany planów dalej zaczynają trening, gdy ktoś chce jeszcze jeden. Zalecany dzień nazywa się tam „Następny” zamiast „Dziś”.
4. O północy czasu lokalnego zalecany dzień znów jest proponowany.

## Rozważana alternatywa

- Zostawić przycisk, tylko spokojniejszy: dalej proponowałby trening, a o to właśnie było zgłoszenie.

## Konsekwencje

- Drugi trening tego samego dnia to jedno dotknięcie więcej.
- **Zabezpieczenie:** `trainedToday` w `shared/parity/workoutDates.json`, `HomeScreen.test.tsx` w obu klientach.
