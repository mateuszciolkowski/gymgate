---
paths: [backend/prisma/seedWorkoutPlans.ts, frontend/src/utils/planFamilies.ts, mobile/src/domain/planFamilies.ts, frontend/src/utils/planMatch.ts, mobile/src/domain/planMatch.ts, frontend/src/features/plans/components/PlansScreen.tsx, mobile/src/features/plans/PlansScreen.tsx, shared/parity/planFamilies.json, shared/parity/planMatch.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 113 — A Ready Plan Comes in Variants by the Number of Days

Extends ADR 099 and 100; changes the button text of ADR 065.

## Context

The owner wants the same ready plan for 2, 3 or 4 days a week, each properly adapted (#577), and a clear way to see that a ready plan becomes one's own, editable plan (#580).

## Decision

1. **A variant is an ordinary built-in plan** named "<plan> <n> dni", e.g. "FBW Kobieta 2 dni". The six plans of ADR 099 keep their names. No new table or field: installed app builds show the variants as separate plans.
2. **Clients group by the name.** "Gotowe" shows one card per plan with "Ile dni w tygodniu" to switch, and opens on the original plan.
3. **Variants are written by hand**, not cut automatically: with fewer days a workout covers more of the body, with more days the muscles are split. Nine variants: FBW for 2 days, Góra/dół for 2 and 3, Pośladki i całe ciało for 2 and 4, Push-pull-legs for 6.
4. **The survey asks for 2, 3, 4 or 5–6 days** and proposes the matching variant, or the original plan when the variant is not in the database.
5. **The button reads "Dodaj do moich planów"**, and the dialog says the ready plan stays unchanged.

## Consequences

- A built-in plan renamed by an admin leaves its group and shows as its own card.
- The shared database gets the variants only after `backend/scripts/add-builtin-content.ts` runs on it. Until then the clients show the original plans.
- **Guardrail:** `planFamilies.json`, `planMatch.json`, `backend/prisma/seedWorkoutPlans.test.ts`, the Plany tests in both clients.

---

<!-- PL -->

# ADR 113 — Gotowy plan ma warianty według liczby dni

Rozszerza ADR 099 i 100; zmienia napis przycisku z ADR 065.

## Kontekst

Właściciel chce tego samego gotowego planu na 2, 3 albo 4 dni w tygodniu, za każdym razem dobrze dostosowanego (#577), i jasnego sygnału, że z gotowego planu powstaje własny, który można zmieniać (#580).

## Decyzja

1. **Wariant to zwykły gotowy plan** o nazwie „<plan> <n> dni”, np. „FBW Kobieta 2 dni”. Sześć planów z ADR 099 zachowuje nazwy. Nie ma nowej tabeli ani pola: zainstalowane wersje apki pokażą warianty jako osobne plany.
2. **Klienty grupują po nazwie.** „Gotowe” pokazuje jedną kartę na plan z wyborem „Ile dni w tygodniu” i otwiera ją na planie podstawowym.
3. **Warianty są napisane ręcznie**, a nie przycięte automatem: przy mniejszej liczbie dni trening obejmuje większą część ciała, przy większej mięśnie są podzielone. Dziewięć wariantów: FBW na 2 dni, Góra/dół na 2 i 3, Pośladki i całe ciało na 2 i 4, Push-pull-legs na 6.
4. **Ankieta pyta o 2, 3, 4 albo 5–6 dni** i proponuje pasujący wariant, a gdy nie ma go w bazie, plan podstawowy.
5. **Przycisk brzmi „Dodaj do moich planów”**, a okno mówi, że gotowy plan zostaje bez zmian.

## Konsekwencje

- Gotowy plan, któremu admin zmieni nazwę, wypada z grupy i ma własną kartę.
- Wspólna baza dostanie warianty dopiero po uruchomieniu na niej `backend/scripts/add-builtin-content.ts`. Do tego czasu klienty pokazują plany podstawowe.
- **Zabezpieczenie:** `planFamilies.json`, `planMatch.json`, `backend/prisma/seedWorkoutPlans.test.ts`, testy Planów w obu klientach.
