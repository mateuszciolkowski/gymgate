---
paths: [frontend/src/utils/homeHints.ts, mobile/src/domain/homeHints.ts, frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, shared/parity/homeHints.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-102 – Start Compares Results Within One Gym

Supersedes in part: [ADR 062](062-start-achievements.md) and [ADR 088](088-drop-note-is-calm.md) (which session the drop note compares with) and [ADR 056](056-start-tab-home-screen.md) (which sessions the hints read).

## Context

The owner trains now and then in another gym (#552). The same machine has another ratio there, so Start said "Ostatnio słabiej" after a normal workout. The opposite was also possible: a lighter machine gave a false "Ostatnio dobrze Ci idzie", and its weight became today's target at home. The workout screen already keeps machine setups apart (ADR 035); Start did not.

## Decision

1. **The place of an exercise** is its named machine, else the workout's gym; a workout without a gym counts as the default gym, or the gym with most completed workouts.
2. **"Ostatnio słabiej"** compares only with the previous session in the same place, for every exercise. The first time in a gym says nothing.
3. **"Ostatnio dobrze Ci idzie"** reads, for a machine exercise, only the sessions in the place of the newest one. Free weights count everywhere, a kilogram is the same there.
4. **"Dziś spróbuj"** for a machine exercise reads only the home gym's sessions, and stays silent when the exercise was last done elsewhere.

## Alternative considered

- Converting the weight with the ratio of ADR 035: it needs several sessions in both gyms, which an occasional visit does not have.
- Asking about the gym before each hint: another question for something the data already says.

## Consequences

- After moving to a new gym the machine targets are silent until it is the default gym or has most workouts.
- A real drop in another gym is not mentioned.
- **Guardrail:** `shared/parity/homeHints.json` (`dip`, `gyms`) in both parity suites.

<!-- PL -->

# ADR-102 – Start porównuje wyniki w obrębie jednej siłowni

Częściowo zastępuje: [ADR 062](062-start-achievements.md) i [ADR 088](088-drop-note-is-calm.md) (z którym treningiem porównuje notatka o spadku) oraz [ADR 056](056-start-tab-home-screen.md) (które treningi czytają podpowiedzi).

## Kontekst

Właściciel czasem ćwiczy na innej siłowni (#552). Ta sama maszyna ma tam inne przełożenie, więc Start pisał „Ostatnio słabiej” po zwykłym treningu. Możliwe było też odwrotne: lżejsza maszyna dawała fałszywe „Ostatnio dobrze Ci idzie”, a jej ciężar stawał się dzisiejszym celem w domowej siłowni. Ekran treningu już rozdziela ustawienia maszyn (ADR 035), Start tego nie robił.

## Decyzja

1. **Miejsce ćwiczenia** to jego nazwana maszyna, a bez niej siłownia treningu; trening bez siłowni liczy się jako domyślna siłownia albo ta z największą liczbą ukończonych treningów.
2. **„Ostatnio słabiej”** porównuje tylko z poprzednim treningiem w tym samym miejscu, dla każdego ćwiczenia. Pierwszy raz na siłowni nic nie mówi.
3. **„Ostatnio dobrze Ci idzie”** dla ćwiczenia na maszynie czyta tylko treningi z miejsca najnowszego. Wolne ciężary liczą się wszędzie, kilogram jest tam taki sam.
4. **„Dziś spróbuj”** dla ćwiczenia na maszynie czyta tylko treningi z domowej siłowni i milczy, gdy ćwiczenie było ostatnio robione gdzie indziej.

## Rozważana alternatywa

- Przeliczanie ciężaru przełożeniem z ADR 035: potrzebuje kilku treningów na obu siłowniach, a przy sporadycznej wizycie ich nie ma.
- Pytanie o siłownię przed każdą podpowiedzią: kolejne pytanie o coś, co już wynika z danych.

## Konsekwencje

- Po przejściu na nową siłownię cele dla maszyn milczą, aż będzie ona domyślna albo będzie miała najwięcej treningów.
- O prawdziwym spadku na innej siłowni aplikacja nie wspomni.
- **Zabezpieczenie:** `shared/parity/homeHints.json` (`dip`, `gyms`) w obu zestawach testów wspólnych reguł.
