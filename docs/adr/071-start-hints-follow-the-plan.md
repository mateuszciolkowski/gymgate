---
paths: [frontend/src/utils/homeHints.ts, mobile/src/domain/homeHints.ts, frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, shared/parity/homeHints.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-21
---

# ADR-071 – Start Hints Follow the Recommended Plan

Partly supersedes [ADR 056](056-start-tab-home-screen.md), point 4.

## Context

The owner asked (#431, 21.12.2026) that the hints on Start are either general or about the recommended plan. The target hint already read the next plan, but the progress hint could praise an exercise from another day, and the app read the first favourite plan instead of the active plan's recommended day (ADR 067).

## Decision

1. With a next plan (the active plan's recommended day, else the first quick-start plan) both hints speak only about its exercises. None of them has progress to show: no progress hint.
2. Without a next plan the progress hint stays general, over every exercise.
3. With an active plan the heading names the day: "Podpowiedzi · Trening B".
4. The note on a drop under "Twoje osiągnięcia" (ADR 062) is about the last workout, not a hint, and does not change.

## Alternative considered

- Falling back to a general progress hint when the plan has none: it would again mix in an unrelated exercise.
- A setting "general / plan": one more switch for a choice the active plan already makes.

## Consequences

- Fewer hints on some days; each one is useful for today's workout.
- **Guardrail:** `shared/parity/homeHints.json` (`planItems` cases) and the Start screen tests in both clients.

<!-- PL -->

# ADR-071 – Podpowiedzi na Starcie dotyczą zalecanego planu

Częściowo zastępuje [ADR 056](056-start-tab-home-screen.md), punkt 4.

## Kontekst

Właściciel poprosił (#431, 21.12.2026), żeby podpowiedzi na Starcie były albo ogólne, albo dotyczyły zalecanego planu. Podpowiedź celu czytała już następny plan, ale podpowiedź postępu mogła chwalić ćwiczenie z innego dnia, a apka brała pierwszy ulubiony plan zamiast zalecanego dnia aktywnego planu (ADR 067).

## Decyzja

1. Gdy jest następny plan (zalecany dzień aktywnego planu, a bez niego pierwszy plan szybkiego startu), obie podpowiedzi dotyczą tylko jego ćwiczeń. Żadne nie ma postępu do pokazania: nie ma podpowiedzi postępu.
2. Bez następnego planu podpowiedź postępu zostaje ogólna, ze wszystkich ćwiczeń.
3. Przy aktywnym planie nagłówek nazywa dzień: „Podpowiedzi · Trening B”.
4. Notka o spadku pod „Twoje osiągnięcia” (ADR 062) dotyczy ostatniego treningu, nie jest podpowiedzią i się nie zmienia.

## Rozważana alternatywa

- Powrót do ogólnej podpowiedzi postępu, gdy plan żadnej nie ma: znowu mieszałaby się z niezwiązanym ćwiczeniem.
- Ustawienie „ogólne / plan”: kolejny przełącznik dla wyboru, którego dokonuje już aktywny plan.

## Konsekwencje

- W niektóre dni podpowiedzi jest mniej; każda przydaje się w dzisiejszym treningu.
- **Zabezpieczenie:** `shared/parity/homeHints.json` (przypadki `planItems`) i testy ekranu Start w obu klientach.
