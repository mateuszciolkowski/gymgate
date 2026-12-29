---
paths: [frontend/src/utils/weeklyStreak.ts, mobile/src/domain/weeklyStreak.ts, frontend/src/utils/planShelf.ts, mobile/src/domain/planShelf.ts, frontend/src/utils/workoutDates.ts, mobile/src/domain/workoutDates.ts, backend/src/modules/coach/coach.repository.ts, shared/parity/planShelf.json, shared/parity/workoutDates.json, shared/parity/weeklyStreak.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 130 — Every Finished Workout Counts Towards the Week

Supersedes ADR 125 and partly ADR 129 (which plans the card "Luźny trening" shows, what today's training is).

## Context

ADR 125 let the user take a plan or a workout out of the weekly goal. Before it reached production the owner decided against it: a workout done is a workout done, also an extra one, and a choice nobody needs is only one more thing to understand.

## Decision

1. **Every finished workout counts** towards the weekly goal, the streak and the coach's week. The switches, the line in the summary and the label "poza celem" are gone. A workout marked earlier counts too.
2. **"Luźny trening" on Start shows the own plans beside the active one,** favourites first, at most three; "Inne treningi" in "Trenuj" has the same rows. Without an active plan "Zacznij trening" already lists the plans, so there is no card.
3. **With an active plan, a workout of another plan is not today's training:** Start still offers the main plan's day. A workout without a plan is, as in ADR 098.
4. **A copy of a built-in plan becomes active when none is,** as before ADR 125.
5. **The column `outsideGoal` and its API fields stay, unused.** The migration is applied on dev, and removing it would gain nothing.

## Alternatives considered

- Only starred plans in the card: a new plan would not appear until someone finds the star.
- Dropping the column: a second migration on shared data for no visible gain.

## Consequences

- People with two or more own plans see the card without setting anything.
- **Guardrail:** `other` in `shared/parity/planShelf.json`, `mainWorkouts` in `shared/parity/workoutDates.json`, `outsideGoal.itest.ts` in the backend.

---

<!-- PL -->

# ADR 130 — Każdy ukończony trening liczy się do tygodnia

Zastępuje ADR 125 i częściowo ADR 129 (które plany pokazuje karta „Luźny trening” i co jest dzisiejszym treningiem).

## Kontekst

ADR 125 pozwalał wyłączyć plan albo trening z celu tygodnia. Zanim trafił na produkcję, właściciel z niego zrezygnował: zrobiony trening to zrobiony trening, także dodatkowy, a wybór, którego nikt nie potrzebuje, to tylko kolejna rzecz do zrozumienia.

## Decyzja

1. **Liczy się każdy ukończony trening** do celu tygodnia, serii i tygodnia u trenera. Nie ma przełączników, linii w podsumowaniu ani napisu „poza celem”. Trening oznaczony wcześniej też się liczy.
2. **„Luźny trening” na Starcie pokazuje własne plany inne niż aktywny,** najpierw ulubione, najwyżej trzy; „Inne treningi” w „Trenuj” mają te same wiersze. Bez aktywnego planu plany są już w „Zacznij trening”, więc karty nie ma.
3. **Przy aktywnym planie trening z innego planu nie jest dzisiejszym treningiem:** Start dalej proponuje dzień głównego planu. Trening bez planu nim jest, jak w ADR 098.
4. **Kopia gotowego planu staje się aktywna, gdy żadnego nie ma,** jak przed ADR 125.
5. **Kolumna `outsideGoal` i jej pola w API zostają, nieużywane.** Migracja jest już na dev, a usuwanie nic by nie dało.

## Rozważone alternatywy

- W karcie tylko plany z gwiazdką: nowy plan nie pojawiłby się, dopóki ktoś nie znajdzie gwiazdki.
- Usunięcie kolumny: druga migracja na wspólnych danych bez widocznego zysku.

## Konsekwencje

- Osoby z co najmniej dwoma własnymi planami widzą kartę bez ustawiania czegokolwiek.
- **Zabezpieczenie:** `other` w `shared/parity/planShelf.json`, `mainWorkouts` w `shared/parity/workoutDates.json`, `outsideGoal.itest.ts` w backendzie.
