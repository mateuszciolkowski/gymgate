---
paths: [frontend/src/utils/firstSetup.ts, mobile/src/domain/firstSetup.ts, shared/parity/firstSetup.json, frontend/src/features/workouts/components/FirstSetupCard.tsx, mobile/src/features/workouts/FirstSetupCard.tsx, frontend/src/features/workouts/components/QuestionStep.tsx, mobile/src/features/workouts/QuestionStep.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-103 – The First Settings Come Right After the First Plan

## Context

Suggestions, the rest timer, the weekly goal and weight tracking are off or at their defaults until someone finds Ustawienia → Trening, so new users never learn they exist. The owner asked for a very simple start with two ways: go with the defaults, or fill it in (#540).

## Decision

1. **One card on Start**, "Plan jest gotowy", shown once after the first plan is chosen and before the first workout: "Zostaw domyślne" or "Ustaw po swojemu".
2. **Six questions, one at a time**, in the form of the plan survey: weekly goal, suggestions, rest, weight step, weight tracking, body drawing. The present value is marked. "Pomiń" leaves it.
3. **Every answer is saved at once** in the same place as in Ustawienia → Trening; there is no second copy of the settings. The backend does not change.
4. **The guide waits**: its next button is not on the screen until the card is gone.
5. That it was answered is kept on the device, per account, because most of these settings are kept on the device too.

## Alternative considered

- Asking before the plan: more questions before the first useful thing.
- One long form: shows everything at once, which is what the settings screen already does.

## Consequences

- On a second device the card shows again until the first workout.
- The default gym is not asked: it needs the map, and a workout asks for the gym anyway.
- A new training setting has to be considered for `SETUP_QUESTIONS`.
- **Guardrail:** `shared/parity/firstSetup.json` in both parity suites, `FirstSetupCard.test.tsx` and `HomeScreen.test.tsx` in both clients.

<!-- PL -->

# ADR-103 – Pierwsze ustawienia zaraz po pierwszym planie

## Kontekst

Sugestie, timer przerwy, cel tygodniowy i śledzenie wagi są wyłączone albo domyślne, dopóki ktoś nie znajdzie Ustawienia → Trening, więc nowe osoby nie wiedzą, że to istnieje. Właściciel poprosił o bardzo prosty start z dwiema drogami: lecę domyślnie albo wypełniam (#540).

## Decyzja

1. **Jedna karta na Starcie**, „Plan jest gotowy”, pokazana raz, po wyborze pierwszego planu i przed pierwszym treningiem: „Zostaw domyślne” albo „Ustaw po swojemu”.
2. **Sześć pytań, po jednym naraz**, w formie ankiety planu: cel tygodniowy, sugestie, przerwa, krok ciężaru, śledzenie wagi, sylwetka. Obecna wartość jest zaznaczona. „Pomiń” ją zostawia.
3. **Każda odpowiedź zapisuje się od razu** w tym samym miejscu co w Ustawienia → Trening; nie ma drugiej kopii ustawień. Backend się nie zmienia.
4. **Przewodnik czeka**: jego następnego przycisku nie ma na ekranie, dopóki karta nie zniknie.
5. To, że odpowiedź padła, zostaje na urządzeniu, osobno dla konta, bo większość tych ustawień też jest na urządzeniu.

## Rozważana alternatywa

- Pytania przed planem: więcej pytań przed pierwszą przydatną rzeczą.
- Jeden długi formularz: pokazuje wszystko naraz, a to już robi ekran ustawień.

## Konsekwencje

- Na drugim urządzeniu karta pokaże się znowu, aż do pierwszego treningu.
- O domyślną siłownię nie pytamy: potrzebna jest mapa, a trening i tak pyta o siłownię.
- Nowe ustawienie treningu trzeba rozważyć w `SETUP_QUESTIONS`.
- **Zabezpieczenie:** `shared/parity/firstSetup.json` w obu zestawach testów wspólnych reguł, `FirstSetupCard.test.tsx` i `HomeScreen.test.tsx` w obu klientach.
