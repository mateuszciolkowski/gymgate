---
paths: [backend/prisma/migrations/20261220150000_add_plan_days/migration.sql, backend/src/modules/plan/plan.schema.ts, backend/src/modules/plan/plan.service.ts, backend/src/modules/sync/sync.schema.ts, backend/prisma/seedWorkoutPlans.ts, frontend/src/utils/planDays.ts, mobile/src/domain/planDays.ts, frontend/src/features/plans/components/PlansScreen.tsx, frontend/src/features/plans/components/PlanFormScreen.tsx, mobile/src/features/plans/PlansScreen.tsx, mobile/src/features/plans/PlanFormScreen.tsx, mobile/src/db/repositories/plans.ts, shared/parity/planDays.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-065 – Plans With Days

## Context

A training program such as "FBW Kobieta" was three separate plans: "FBW Kobieta - Trening A", "- Trening B" and "- Trening C". The owner asked (20.12.2026) for one plan with a main name and any number of days, each with its own name, and for the "Gotowe" button "Utwórz własny plan" to read "Zacznij z tym planem". Constraints: both clients and old app builds keep working (installed builds cannot be force-updated), the change is additive, and dev and prod share one database. The owner chose: the plan groups days; the migration groups the built-in plans, own plans are grouped by hand in the app.

## Decision

1. **A day stays a full plan.** `workout_plans` gets four nullable columns: `programId`, `programName`, `dayName`, `dayOrder`. Rows sharing `programId` are the days of one plan named `programName`; NULL = a one-day plan. No new table: items, versions (ADR 046), favourites, workouts and the sync trigger keep working per day.
2. **A day's row name is "<plan> - <day>"**, so builds that do not know the day fields show every day as its own plan, as today.
3. **API and sync are additive.** `POST/PUT /api/plans` and the push ops `plan.create`/`plan.update` take the four optional fields (omitted keeps the stored value, null clears); `POST /api/plans/{id}/duplicate` and `plan.duplicate` take optional `programId` and `programName`; the copy keeps its day name and order. Pull sends the fields; app migration 0014 adds the columns and clears the sync cursor.
4. **Migration `20261220150000_add_plan_days`** groups only the built-in "FBW Mężczyzna/Kobieta - Trening A/B/C" into "FBW Mężczyzna" and "FBW Kobieta" with days "Trening A/B/C" (programId = md5 of the prefix as a UUID; the seed uses the same rule). Names stay. Own plans are untouched.
5. **Plans list.** A plan with days is one card: name, "N dni", and its days in order, each a plan card with its day name. An own day keeps "Rozpocznij trening" and its "⋯" menu; the plan card has "+ Dzień". Tab counts count plans, not days.
6. **Built-in.** The main action is "Zacznij z tym planem" (one-day and with days). For a plan with days it is on the plan card and copies every day into one new plan, each day "<name> - <day>"; the name must leave every day name free (`programCopyName`, `programCopyError`).
7. **Plan form.** An optional "Plan z dniami" field (suggestions: the user's plans with days); with it the name field becomes "Nazwa dnia". The day joins the user's plan of that name (case and spaces ignored, its spelling kept), last, or starts a new one (`programChoice`). Clearing the field makes it a one-day plan again.
8. Logic in `planDays.ts` in both clients, fixture `shared/parity/planDays.json`.

## Alternatives considered

- A new `workout_programs` table with a foreign key: cleaner, but one more synced table (trigger, pull, push, local schema) for what four columns on the existing row give, and old builds would gain nothing.
- Renaming the built-in plans to the day name only: old builds would show three plans called "Trening A".
- Grouping own plans by their names in the migration: names are free text; the owner chose to group them by hand.

## Consequences

- One plan, many days, in both clients; old builds keep seeing days as plans.
- Starting a workout, quick start on Start and the "Nowy trening" picker still list days by their full row name.
- **Guardrail:** `shared/parity/planDays.json` in both parity suites; backend `seedWorkoutPlans.test.ts`, `plan.service.test.ts`, `plan.controller.test.ts`; `repositories.test.ts` and `pull.test.ts` (app); `PlansScreen.test.tsx`, `PlanFormScreen.test.tsx` (PWA) and `plans.test.tsx` (app).

<!-- PL -->

# ADR-065 – Plany z dniami

## Kontekst

Program treningowy, np. „FBW Kobieta”, był trzema osobnymi planami: „FBW Kobieta - Trening A”, „- Trening B” i „- Trening C”. Właściciel poprosił (20.12.2026) o jeden plan z nazwą główną i dowolną liczbą dni, każdy z własną nazwą, oraz o to, żeby przycisk „Utwórz własny plan” w „Gotowe” brzmiał „Zacznij z tym planem”. Ograniczenia: oba klienty i stare wersje aplikacji działają dalej (zainstalowanych wersji nie da się wymusić), zmiana jest addytywna, a dev i prod dzielą jedną bazę. Właściciel wybrał: plan grupuje dni; migracja grupuje plany wbudowane, własne plany grupuje się ręcznie w aplikacji.

## Decyzja

1. **Dzień zostaje pełnym planem.** `workout_plans` dostaje cztery kolumny z NULL: `programId`, `programName`, `dayName`, `dayOrder`. Wiersze z tym samym `programId` to dni jednego planu o nazwie `programName`; NULL = plan jednodniowy. Bez nowej tabeli: pozycje, wersje (ADR 046), ulubione, treningi i trigger synchronizacji działają dalej per dzień.
2. **Nazwa wiersza dnia to „<plan> - <dzień>”**, więc wersje nieznające pól dni pokazują każdy dzień jako osobny plan, jak dotąd.
3. **API i synchronizacja są addytywne.** `POST/PUT /api/plans` i operacje push `plan.create`/`plan.update` przyjmują cztery opcjonalne pola (pominięte zostawia wartość, null czyści); `POST /api/plans/{id}/duplicate` i `plan.duplicate` przyjmują opcjonalne `programId` i `programName`; kopia zachowuje nazwę i kolejność dnia. Pull wysyła pola; migracja aplikacji 0014 dodaje kolumny i czyści kursor synchronizacji.
4. **Migracja `20261220150000_add_plan_days`** grupuje tylko wbudowane „FBW Mężczyzna/Kobieta - Trening A/B/C” w „FBW Mężczyzna” i „FBW Kobieta” z dniami „Trening A/B/C” (programId = md5 prefiksu jako UUID; seed stosuje tę samą regułę). Nazwy zostają. Własne plany bez zmian.
5. **Lista planów.** Plan z dniami to jedna karta: nazwa, „N dni” i dni po kolei, każdy jako karta planu z nazwą dnia. Własny dzień ma „Rozpocznij trening” i swoje menu „⋯”; karta planu ma „+ Dzień”. Liczniki zakładek liczą plany, nie dni.
6. **Gotowe.** Główna akcja to „Zacznij z tym planem” (dla planu jednodniowego i z dniami). Dla planu z dniami jest na karcie planu i kopiuje wszystkie dni do jednego nowego planu, każdy dzień „<nazwa> - <dzień>”; nazwa musi zostawić wolne wszystkie nazwy dni (`programCopyName`, `programCopyError`).
7. **Formularz planu.** Opcjonalne pole „Plan z dniami” (podpowiedzi: plany z dniami użytkownika); z nim pole nazwy staje się „Nazwa dnia”. Dzień dołącza do planu użytkownika o tej nazwie (bez znaczenia wielkość liter i spacje, zostaje jego pisownia), na koniec, albo zaczyna nowy (`programChoice`). Wyczyszczenie pola robi z niego znów plan jednodniowy.
8. Logika w `planDays.ts` w obu klientach, fixture `shared/parity/planDays.json`.

## Rozważone alternatywy

- Nowa tabela `workout_programs` z kluczem obcym: czystsze, ale to kolejna synchronizowana tabela (trigger, pull, push, schemat lokalny) dla tego, co dają cztery kolumny na istniejącym wierszu, a stare wersje nic by nie zyskały.
- Zmiana nazw planów wbudowanych na samą nazwę dnia: stare wersje pokazałyby trzy plany „Trening A”.
- Grupowanie własnych planów po nazwach w migracji: nazwy to dowolny tekst; właściciel wybrał grupowanie ręczne.

## Konsekwencje

- Jeden plan, wiele dni, w obu klientach; stare wersje dalej widzą dni jako plany.
- Start treningu, szybki start na Start i wybór w „Nowy trening” dalej listują dni pełną nazwą wiersza.
- **Zabezpieczenie:** `shared/parity/planDays.json` w obu zestawach parity; backend `seedWorkoutPlans.test.ts`, `plan.service.test.ts`, `plan.controller.test.ts`; `repositories.test.ts` i `pull.test.ts` (aplikacja); `PlansScreen.test.tsx`, `PlanFormScreen.test.tsx` (PWA) i `plans.test.tsx` (aplikacja).
