---
paths: [frontend/src/utils/planTabs.ts, mobile/src/domain/planList.ts, frontend/src/utils/starterPlans.ts, mobile/src/domain/starterPlans.ts, frontend/src/utils/workoutDates.ts, mobile/src/domain/workoutDates.ts, shared/parity/planTemplates.json, backend/prisma/migrations/20261220120000_add_plan_audience/migration.sql]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-058 – Built-in Plans Are Templates With an Audience; Users Always Train Their Own Copy

## Context

The owner asked (#402) for plans marked for men, women or unisex with a filter, and for an obvious "create a plan based on this one" button: users should not train on the ready plans directly, but get their own version at once, named as they like, which they can then edit. Until now a built-in plan had "Rozpocznij trening" like any other, copying was hidden in the "⋯" menu as "Duplikuj", and the copy was always called "<name> (kopia)".

## Decision

1. **Audience.** `WorkoutPlan.audience` is a nullable enum `PlanAudience` (`MALE`, `FEMALE`, `UNISEX`), used for built-in plans only; NULL (own plans, or a built-in plan an admin adds later) reads as `UNISEX`. Migration `20261220120000_add_plan_audience` adds the column and tags the existing built-in plans by name ("Mężczyzna" → MALE, "Kobieta" → FEMALE, the rest UNISEX); the seed does the same for fresh databases. The API only reads it (`GET /api/plans`, the sync pull); the app stores it in `plans.audience` (local migration 0013 clears the sync cursor so a full snapshot fills it).
2. **Filter.** The "Gotowe" tab has chips "Wszystkie / Mężczyzna / Kobieta / Uniseks"; "Mężczyzna" and "Kobieta" also show unisex plans. Each built-in card shows its audience. Pure `byAudience` in both clients, fixture `shared/parity/planTemplates.json`.
3. **Built-in plans are templates.** Their card's only main action is "Utwórz własny plan" (no "Rozpocznij trening", no "⋯" menu unless the user is an admin). It opens a small dialog with a name field prefilled with the plan's name ("<name> (kopia)" when the user already has that name; `copyName`, `copyNameError` in the fixture) and "Utwórz plan". The copy reuses the existing duplicate: same exercises, order, alternatives and supersets; `POST /api/plans/{id}/duplicate` takes an optional `{ name }` (additive), the app's `plan.duplicate` push op already carried `name`. The user lands on "Moje" with a toast.
4. **Users train their own plans only.** The new-workout sheet lists only own plans (with a hint where to copy a ready one when there are none). "Zacznij z gotowego planu" on the Start screen before the first workout keeps its one tap: it copies the built-in plan under its name, or reuses the user's plan with that name (`ownCopyOf`), and starts the workout on it.
5. **Old data stays.** Workouts already linked to built-in plans keep the link; installed app builds can still start a workout on a built-in plan and the server still accepts it.

## Alternative considered

- A free-text or boolean "for women" field: the owner named three options; an enum keeps the filter exact.
- Letting the admin set the audience in the plan form: needs a new field in `plan.create/update` (REST and push); not needed for the current six built-in plans, left as open question OQ-5.
- Opening the plan editor right after the copy: one more screen for users who only want to train; "Moje" with the new plan on top shows both "Rozpocznij trening" and "Edytuj".

## Consequences

- One more step before the first workout on a ready plan, but every workout runs on a plan the user owns and can change, and plan history and versions belong to the user.
- Favourite stars on built-in plans no longer put them into the new-workout sheet.
- **Guardrail:** both parity suites (`planTemplates`, `startPlans`, `starterPlans`), `PlansScreen.test.tsx`, `startFromPlan.test.ts`, `WorkoutFormModal.test.tsx`, `usePlanActions.test.ts` (PWA), `plans.test.tsx`, `HomeScreen.test.tsx`, `repositories.test.ts`, `pull.test.ts`, `migrations.test.ts` (app), `plan-templates.itest.ts` and `duplicatePlanSchema` tests (backend).

<!-- PL -->

# ADR-058 – Plany wbudowane to szablony z odbiorcą; użytkownik zawsze trenuje na własnej kopii

## Kontekst

Właściciel poprosił (#402) o plany oznaczone dla mężczyzn, kobiet albo uniseks z filtrem oraz o czytelny przycisk „utwórz plan na podstawie tego”: użytkownicy nie mają trenować bezpośrednio na gotowych planach, tylko od razu dostać własną wersję, nazwaną po swojemu, którą potem mogą edytować. Dotąd plan wbudowany miał „Rozpocznij trening” jak każdy inny, kopiowanie było schowane w menu „⋯” jako „Duplikuj”, a kopia zawsze nazywała się „<nazwa> (kopia)”.

## Decyzja

1. **Odbiorca.** `WorkoutPlan.audience` to enum `PlanAudience` (`MALE`, `FEMALE`, `UNISEX`), może być null, używany tylko przy planach wbudowanych; NULL (plany własne albo plan wbudowany dodany później przez admina) czyta się jako `UNISEX`. Migracja `20261220120000_add_plan_audience` dodaje kolumnę i oznacza istniejące plany wbudowane po nazwie („Mężczyzna” → MALE, „Kobieta” → FEMALE, reszta UNISEX); seed robi to samo na świeżej bazie. API tylko go czyta (`GET /api/plans`, pull synchronizacji); aplikacja trzyma go w `plans.audience` (lokalna migracja 0013 czyści kursor synchronizacji, więc pełny snapshot go uzupełnia).
2. **Filtr.** Zakładka „Gotowe” ma chipy „Wszystkie / Mężczyzna / Kobieta / Uniseks”; „Mężczyzna” i „Kobieta” pokazują też plany uniseks. Każda karta planu wbudowanego pokazuje odbiorcę. Czysta funkcja `byAudience` w obu klientach, fixture `shared/parity/planTemplates.json`.
3. **Plany wbudowane to szablony.** Jedyna główna akcja ich karty to „Utwórz własny plan” (bez „Rozpocznij trening”, bez menu „⋯”, chyba że użytkownik jest adminem). Otwiera małe okno z polem nazwy wypełnionym nazwą planu („<nazwa> (kopia)”, gdy użytkownik już ma taką nazwę; `copyName`, `copyNameError` w fixture) i „Utwórz plan”. Kopia używa istniejącego duplikowania: te same ćwiczenia, kolejność, alternatywy i superserie; `POST /api/plans/{id}/duplicate` przyjmuje opcjonalne `{ name }` (addytywnie), operacja push `plan.duplicate` aplikacji już niosła `name`. Użytkownik ląduje w „Moje” z toastem.
4. **Użytkownik trenuje tylko na własnych planach.** Arkusz nowego treningu pokazuje tylko własne plany (z podpowiedzią, gdzie skopiować gotowy, gdy nie ma żadnego). „Zacznij z gotowego planu” na ekranie Start przed pierwszym treningiem zostaje jednym dotknięciem: kopiuje plan wbudowany pod jego nazwą albo używa planu użytkownika o tej nazwie (`ownCopyOf`) i zaczyna na nim trening.
5. **Stare dane zostają.** Treningi już powiązane z planami wbudowanymi zachowują powiązanie; zainstalowane wersje aplikacji nadal mogą zacząć trening na planie wbudowanym, a serwer nadal to przyjmuje.

## Rozważone alternatywy

- Pole tekstowe albo flaga „dla kobiet”: właściciel wymienił trzy opcje; enum utrzymuje filtr dokładnym.
- Ustawianie odbiorcy przez admina w formularzu planu: wymaga nowego pola w `plan.create/update` (REST i push); niepotrzebne dla obecnych sześciu planów wbudowanych, zostawione jako otwarte pytanie OQ-5.
- Otwarcie edytora planu zaraz po kopii: jeden ekran więcej dla tych, którzy chcą tylko trenować; „Moje” z nowym planem pokazuje i „Rozpocznij trening”, i „Edytuj”.

## Konsekwencje

- Jeden krok więcej przed pierwszym treningiem na gotowym planie, ale każdy trening idzie na planie, który użytkownik posiada i może zmienić, a historia i wersje planu należą do niego.
- Gwiazdki na planach wbudowanych nie wstawiają ich już do arkusza nowego treningu.
- **Zabezpieczenie:** oba zestawy parytetu (`planTemplates`, `startPlans`, `starterPlans`), `PlansScreen.test.tsx`, `startFromPlan.test.ts`, `WorkoutFormModal.test.tsx`, `usePlanActions.test.ts` (PWA), `plans.test.tsx`, `HomeScreen.test.tsx`, `repositories.test.ts`, `pull.test.ts`, `migrations.test.ts` (apka), `plan-templates.itest.ts` i testy `duplicatePlanSchema` (backend).
