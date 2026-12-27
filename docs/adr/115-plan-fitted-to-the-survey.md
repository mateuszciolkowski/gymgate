---
paths: [backend/prisma/seedWorkoutPlans.ts, backend/scripts/builtin-plans-sql.ts, frontend/src/utils/planMatch.ts, mobile/src/domain/planMatch.ts, frontend/src/utils/planTailor.ts, mobile/src/domain/planTailor.ts, frontend/src/features/workouts/components/PlanMatchCard.tsx, mobile/src/features/workouts/PlanMatchCard.tsx, frontend/src/features/plans/startFromPlan.ts, mobile/src/features/workouts/startFromPlan.ts, shared/parity/planMatch.json, shared/parity/planTailor.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 115 — Every Ready Plan Has Its Variants, and the Survey Fits the Plan to the User

Partly supersedes ADR 099 (point 4, for plans only), 100 (points 1 and 3) and 113 (points 3 and 4).

## Context

The owner wants every ready plan in variants by the days of the week, the new ones really present in the app, a richer survey where the user picks the muscles to focus on, and another name for "Pośladki i całe ciało".

## Decision

1. **Variants:** FBW 2, 3, 4 days; Góra/dół 2, 3, 4, 5; Push-pull-legs 3, 4, 5, 6, now also for women; Mocne pośladki 2, 3, 4, 5. Together 26 plans, all written by hand.
2. **"Pośladki i całe ciało" is now "Mocne pośladki".** The plan's id, days and workouts stay; own copies keep their name.
3. **The new plans come with a data migration**, so nobody has to remember the script. It only adds and renames: it skips a plan that is there and a plan with an exercise the database does not have. `builtin-plans-sql.ts` generates its list from the seed. Other changes of the built-in content still go through the script of ADR 099.
4. **Seven questions:** for whom, experience, goal, days (2 to 6), time, equipment, and up to three parts to focus on. Every question but the first can be skipped; without parts the plan stays even.
5. **The plan is chosen first, then fitted** (`tailorPlan`): machines in place of free weights, the length cut to the time, and one more exercise for each chosen part on up to two days (three days for a single part). The first two exercises of a workout always stay. Glutes chosen by a woman lead to "Mocne pośladki".
6. **What was changed is shown:** a line under the plan and "dodane dla Ciebie" or "na maszynie" at the exercise. The fitted plan is saved as the user's own plan with those exercises. A name already taken gets "(2)"; choosing the same plan again reuses it.
7. **The survey also opens from "Gotowe"** ("Dobierz plan do mnie"), for someone who has a plan already.

## Alternative considered

- The script of ADR 099 for the new plans: somebody has to remember it each time; the owner did not see the variants of ADR 113 in the app.
- A plan made from scratch by rules: harder to check than a hand-written plan with small changes.

## Consequences

- The migration writes to the shared database as soon as the branch is merged to `dev`. ADR 099 left that moment to the owner, so the owner starts this merge.
- Installed app builds know the old name only: their survey finds one plan fewer for women until the update.
- Point 5 counts exercises, not sets; the number of extra exercises is our own assumption, based on weekly volume mattering most.
- **Guardrail:** `planMatch.json`, `planTailor.json`, `seedWorkoutPlans.test.ts` (every new plan is in a migration), `PlanMatchCard.test.tsx` and `startFromPlan.test.ts` in both clients.

---

<!-- PL -->

# ADR 115 — Każdy gotowy plan ma warianty, a ankieta dopasowuje plan do osoby

Częściowo zastępuje ADR 099 (punkt 4, tylko dla planów), 100 (punkty 1 i 3) i 113 (punkty 3 i 4).

## Kontekst

Właściciel chce każdy gotowy plan w wariantach według dni w tygodniu, nowe plany naprawdę obecne w aplikacji, bogatszą ankietę z wyborem mięśni, na których komuś zależy, i inną nazwę dla „Pośladki i całe ciało”.

## Decyzja

1. **Warianty:** FBW 2, 3, 4 dni; Góra/dół 2, 3, 4, 5; Push-pull-legs 3, 4, 5, 6, teraz także dla kobiet; Mocne pośladki 2, 3, 4, 5. Razem 26 planów, wszystkie ułożone ręcznie.
2. **„Pośladki i całe ciało” to teraz „Mocne pośladki”.** Identyfikator planu, dni i treningi zostają; własne kopie zachowują swoją nazwę.
3. **Nowe plany przychodzą z migracją danych**, więc nikt nie musi pamiętać o skrypcie. Migracja tylko dodaje i zmienia nazwę: pomija plan, który już jest, i plan z ćwiczeniem, którego baza nie ma. Listę generuje z seeda `builtin-plans-sql.ts`. Inne zmiany wbudowanych treści nadal idą przez skrypt z ADR 099.
4. **Siedem pytań:** dla kogo, doświadczenie, cel, dni (od 2 do 6), czas, sprzęt i do trzech partii, na których ktoś chce się skupić. Każde pytanie poza pierwszym można pominąć; bez partii plan zostaje równy.
5. **Najpierw wybór planu, potem dopasowanie** (`tailorPlan`): maszyny zamiast wolnych ciężarów, długość przycięta do czasu i po jednym ćwiczeniu więcej na każdą wybraną partię w najwyżej dwóch dniach (w trzech przy jednej partii). Dwa pierwsze ćwiczenia treningu zawsze zostają. Pośladki wybrane przez kobietę prowadzą do „Mocne pośladki”.
6. **Widać, co się zmieniło:** linia pod planem i „dodane dla Ciebie” albo „na maszynie” przy ćwiczeniu. Dopasowany plan zapisuje się jako własny z tymi ćwiczeniami. Zajęta nazwa dostaje „(2)”, a ponowny wybór tego samego planu używa go jeszcze raz.
7. **Ankieta otwiera się też z „Gotowe”** („Dobierz plan do mnie”), dla kogoś, kto ma już plan.

## Rozważona alternatywa

- Skrypt z ADR 099 dla nowych planów: ktoś musi o nim za każdym razem pamiętać; właściciel nie widział w aplikacji wariantów z ADR 113.
- Plan układany od zera z reguł: trudniejszy do sprawdzenia niż ręcznie ułożony plan z małymi zmianami.

## Konsekwencje

- Migracja pisze do wspólnej bazy od razu po scaleniu gałęzi do `dev`. ADR 099 zostawia ten moment właścicielowi, więc to on uruchamia to scalenie.
- Zainstalowane wersje apki znają tylko starą nazwę: ich ankieta do aktualizacji pokaże kobietom jeden plan mniej.
- Punkt 5 liczy ćwiczenia, a nie serie; liczba dodatkowych ćwiczeń to nasze założenie, oparte na tym, że najwięcej znaczy tygodniowa objętość.
- **Zabezpieczenie:** `planMatch.json`, `planTailor.json`, `seedWorkoutPlans.test.ts` (każdy nowy plan jest w migracji), `PlanMatchCard.test.tsx` i `startFromPlan.test.ts` w obu klientach.
