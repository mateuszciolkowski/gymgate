---
paths: [frontend/src/features/plans/components/PlanFormScreen.tsx, frontend/src/features/plans/components/PlanEditScreen.tsx, frontend/src/features/plans/components/PlansScreen.tsx, mobile/src/features/plans/PlanFormScreen.tsx, mobile/src/features/plans/ProgramEditScreen.tsx, mobile/src/features/plans/PlansScreen.tsx, frontend/src/utils/planDays.ts, mobile/src/domain/planDays.ts, backend/prisma/migrations/20261221140000_add_day_optional/migration.sql, shared/parity/planDays.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-21
---

# ADR-070 – Days Are Created Only Inside a Plan; Extra Days

## Context

ADR 065 made a plan a day of a plan with days through a "Plan z dniami" field in the plan form: the user typed a plan name and a plan with days appeared. The owner found it unintuitive (21.12.2026): a plan normally has days, so days should be created inside a plan. The "Edytuj" button on the card looked weak. The owner also wants an extra day that does not count in the rotation (e.g. a third workout when there is time).

## Decision

1. **"+ Nowy plan"** asks only for the plan's name and opens "Edytuj plan" (ADR 068) of the new plan, still without rows (a new `programId` in the client); "+ Dodaj dzień" adds days. Leaving a new plan without a day saves nothing.
2. **The plan form edits one day.** The "Plan z dniami" field is gone: a new day gets the plan from where it was opened, the name field is "Nazwa dnia", the row is named "<plan> - <day>", its `dayOrder` is the plan's last + 1. One-day plans from before keep their form. This supersedes the form part of ADR 065 (the data model stays).
3. **"✎ Edytuj plan"** is a full button on the card, as prominent as the active button.
4. **Extra day**: `workout_plans.dayOptional` (boolean, default false, synced with the other day fields, `plan.create` / `plan.update`). An extra day is never "Zalecany dziś" and a workout on it does not move the rotation (`recommendedDayId`); on Start it is listed after the other days, marked "Dodatkowy". It is toggled on "Edytuj plan".

## Consequences

- No hidden way to turn plans into a plan with days; a new plan is always built from its days. Old one-day plans stay as they are.
- The migration only adds a column with a default; old app builds ignore it and still see each day as a plan.
- **Guardrail:** `shared/parity/planDays.json` (`active.recommended`), `plan.schema.test.ts`, the plan and Start screen tests in both clients.

<!-- PL -->

# ADR-070 – Dni tworzy się tylko w planie; dni dodatkowe

## Kontekst

ADR 065 robił z planu dzień planu z dniami przez pole „Plan z dniami” w formularzu planu: użytkownik wpisywał nazwę planu i pojawiał się plan z dniami. Właściciel uznał to za nieintuicyjne (21.12.2026): plan zwykle ma dni, więc dni powinno się tworzyć w planie. Przycisk „Edytuj” na karcie wyglądał słabo. Właściciel chce też dnia dodatkowego, który nie liczy się do kolejki (np. trzeci trening, gdy jest czas).

## Decyzja

1. **„+ Nowy plan”** pyta tylko o nazwę planu i otwiera „Edytuj plan” (ADR 068) nowego planu, jeszcze bez wierszy (nowe `programId` w kliencie); „+ Dodaj dzień” dodaje dni. Wyjście z nowego planu bez dnia niczego nie zapisuje.
2. **Formularz planu edytuje jeden dzień.** Pola „Plan z dniami” nie ma: nowy dzień dostaje plan z miejsca, z którego go otwarto, pole nazwy to „Nazwa dnia”, wiersz nazywa się „<plan> - <dzień>”, jego `dayOrder` to ostatni w planie + 1. Plany jednodniowe sprzed zmiany zachowują swój formularz. To zastępuje część ADR 065 dotyczącą formularza (model danych zostaje).
3. **„✎ Edytuj plan”** to pełny przycisk na karcie, tak widoczny jak przycisk aktywnego planu.
4. **Dzień dodatkowy**: `workout_plans.dayOptional` (boolean, domyślnie false, synchronizowany z pozostałymi polami dnia, `plan.create` / `plan.update`). Dzień dodatkowy nigdy nie jest „Zalecany dziś”, a trening na nim nie przesuwa kolejki (`recommendedDayId`); na Starcie stoi po pozostałych dniach z napisem „Dodatkowy”. Przełącza się go na „Edytuj plan”.

## Konsekwencje

- Nie ma ukrytego sposobu na zamianę planów w plan z dniami; nowy plan zawsze buduje się z dni. Stare plany jednodniowe zostają, jakie są.
- Migracja tylko dodaje kolumnę z wartością domyślną; stare buildy apki ją pomijają i nadal widzą każdy dzień jako plan.
- **Zabezpieczenie:** `shared/parity/planDays.json` (`active.recommended`), `plan.schema.test.ts`, testy ekranów planów i Startu w obu klientach.
