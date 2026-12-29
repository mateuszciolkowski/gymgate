---
paths: [frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, frontend/src/features/workouts/components/OtherWorkouts.tsx, mobile/src/features/workouts/OtherWorkouts.tsx, frontend/src/utils/planShelf.ts, mobile/src/domain/planShelf.ts, frontend/src/utils/workoutDates.ts, mobile/src/domain/workoutDates.ts, shared/parity/planShelf.json, shared/parity/workoutDates.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 129 — Extra Workouts Have Their Own Card on Start: "Na dokładkę"

Partly supersedes ADR 125 (point 3 on "Trening zrobiony", point 7 on Start) and ADR 098 (nothing is offered after today's workout).

## Context

"Inne treningi" (ADR 125) stood under the active plan and disappeared after today's workout. The owner does a quick abs workout right after the main one, so it was gone exactly when it was needed. It also worked the other way round: an abs workout in the morning made Start say "Trening zrobiony" and hid the main plan's day.

## Decision

1. **A card of its own, "Na dokładkę",** with the line "Poza celem tygodnia", lists the user's plans outside the weekly goal, at most three, each started with one tap. Without such plans there is no card.
2. **It stays after today's workout.** It is hidden only during a workout. The main plan is still not offered again the same day.
3. **An extra workout is not today's training.** A workout outside the goal does not turn Start to "Trening zrobiony" or the plan's day to "Następny", unless it is of the active plan itself.
4. **Favourites are not extras.** With an active plan they are in "Trenuj", where "Inne treningi" stays as it was. Without one, an extra stands in its card only, not in "Zacznij trening".

## Alternatives considered

- Keeping the rows inside the active plan's section: they would still vanish with it.
- Names "Coś ekstra" and "Dodatkowe": the first says less, the second is already a day of a plan (ADR 070).

## Consequences

- Start has one more card, only for people who made such a plan.
- **Guardrail:** `extra` in `shared/parity/planShelf.json`, `mainWorkouts` in `shared/parity/workoutDates.json`, `HomeScreen.test.tsx` in both clients.

---

<!-- PL -->

# ADR 129 — Treningi dodatkowe mają własną kartę na Starcie: „Na dokładkę”

Częściowo zastępuje ADR 125 (punkt 3 o „Trening zrobiony”, punkt 7 o Starcie) i ADR 098 (po dzisiejszym treningu nic nie jest proponowane).

## Kontekst

„Inne treningi” (ADR 125) stały pod aktywnym planem i znikały po dzisiejszym treningu. Właściciel robi szybki brzuch zaraz po głównym treningu, więc znikały wtedy, gdy były potrzebne. Działało to też w drugą stronę: poranny brzuch sprawiał, że Start pisał „Trening zrobiony” i chował dzień głównego planu.

## Decyzja

1. **Osobna karta „Na dokładkę”** z linią „Poza celem tygodnia” pokazuje plany użytkownika poza celem tygodnia, najwyżej trzy, każdy zaczynany jednym dotknięciem. Bez takich planów karty nie ma.
2. **Zostaje po dzisiejszym treningu.** Znika tylko w trakcie treningu. Główny plan dalej nie jest tego dnia proponowany drugi raz.
3. **Trening dodatkowy to nie dzisiejszy trening.** Trening poza celem nie zmienia Startu na „Trening zrobiony” ani dnia planu na „Następny”, chyba że jest z samego aktywnego planu.
4. **Ulubione to nie dodatki.** Przy aktywnym planie są w „Trenuj”, gdzie „Inne treningi” zostają jak były. Bez aktywnego planu dodatek stoi tylko w swojej karcie, a nie w „Zacznij trening”.

## Rozważone alternatywy

- Zostawić wiersze w sekcji aktywnego planu: dalej znikałyby razem z nią.
- Nazwy „Coś ekstra” i „Dodatkowe”: pierwsza mówi mniej, druga to już dzień planu (ADR 070).

## Konsekwencje

- Start ma jedną kartę więcej, tylko u osób, które zrobiły taki plan.
- **Zabezpieczenie:** `extra` w `shared/parity/planShelf.json`, `mainWorkouts` w `shared/parity/workoutDates.json`, `HomeScreen.test.tsx` w obu klientach.
