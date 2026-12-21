---
paths: [backend/prisma/migrations/20261221090000_add_active_plan/migration.sql, backend/src/modules/auth/auth.schema.ts, backend/src/modules/sync/sync.schema.ts, frontend/src/utils/planDays.ts, mobile/src/domain/planDays.ts, frontend/src/features/plans/components/PlansScreen.tsx, frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/plans/PlansScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, shared/parity/planDays.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-21
---

# ADR-067 – Active Plan, Recommended Day and Whole-Plan Favourites

## Context

With plans with days (ADR 065) the owner asked (21.12.2026) for: favourites on whole plans, not on days; a button in "Moje" to set a plan as the active one; the Start screen showing only that plan with all its days, the next one marked "Zalecany dziś" (the day after the last one done from that plan); and the days in an order the user sets by drag and drop. The owner chose to keep the active plan on the account (both clients see the same one) and, without an active plan, to keep the current quick start with a hint.

## Decision

1. **Active plan on the account.** A nullable column `users.activePlanKey`: a plan with days' `programId`, or a one-day plan's id (`planKey`). Set by `PATCH /api/auth/me` (`activePlanKey`) and the sync op `profile.setActivePlan`; the sync pull returns it with the profile. No foreign key: a `programId` is not a row; a key whose plan is gone counts as no active plan. The migration only adds the column and a trigger (reusing `gg_sync_log_default_gym()`), so old app builds and the prod backend ignore it.
2. **Recommended day.** `recommendedDayId`: the day after the plan's latest completed workout (`workoutPlanId` among the plan's days), in day order, wrapping round; the first day when none is done.
3. **Day order.** Days of an own plan reorder by drag and drop in "Moje"; each moved day gets its new `dayOrder` through the ordinary plan update (`dayOrderChanges`). Built-in plans are not reorderable.
4. **Start screen.** With an active plan it shows only that plan: all days in order, each startable, the recommended one marked "Zalecany dziś"; it replaces the favourites quick start (ADR 056). Without one the quick start stays, with a hint to set an active plan.
5. **Favourites.** A plan with days has one star; it (un)favourites every day row (the favourites table stays per row, so old builds see each day favourited). A plan with days is favourite when any day is, and stays in one section of the list.

The rules live in `planDays.ts` of both clients, checked by `shared/parity/planDays.json` (`active`).

## Consequences

- Both clients show the same active plan; the app works offline and sends the change through the outbox.
- A deleted active plan simply drops off the Start screen; nothing cleans the key up.
- **Guardrail:** `shared/parity/planDays.json`, `auth.schema.test.ts`, `sync.service.test.ts`, the plans and Start screen tests in both clients.

<!-- PL -->

# ADR-067 – Aktywny plan, zalecany dzień i ulubione całe plany

## Kontekst

Przy planach z dniami (ADR 065) właściciel poprosił (21.12.2026) o: ulubione na całych planach, nie na dniach; przycisk w „Moje”, który ustawia plan jako aktywny; ekran Start pokazujący tylko ten plan ze wszystkimi dniami, z następnym oznaczonym „Zalecany dziś” (dzień po ostatnio zrobionym z tego planu); oraz dni w kolejności, którą użytkownik ustawia przeciąganiem. Właściciel wybrał trzymanie aktywnego planu na koncie (oba klienty widzą ten sam) i, bez aktywnego planu, zostawienie obecnego szybkiego startu z podpowiedzią.

## Decyzja

1. **Aktywny plan na koncie.** Kolumna `users.activePlanKey` dopuszczająca NULL: `programId` planu z dniami albo id planu jednodniowego (`planKey`). Ustawiana przez `PATCH /api/auth/me` (`activePlanKey`) i operację sync `profile.setActivePlan`; pull sync zwraca ją z profilem. Bez klucza obcego: `programId` nie jest wierszem; klucz, którego plan zniknął, liczy się jak brak aktywnego planu. Migracja tylko dodaje kolumnę i trigger (używa `gg_sync_log_default_gym()`), więc stare buildy apki i backend prod ją pomijają.
2. **Zalecany dzień.** `recommendedDayId`: dzień po ostatnim zakończonym treningu z planu (`workoutPlanId` wśród dni planu), w kolejności dni, od nowa po ostatnim; pierwszy dzień, gdy nic nie zrobiono.
3. **Kolejność dni.** Dni własnego planu zmienia się przeciąganiem w „Moje”; każdy przesunięty dzień dostaje nowe `dayOrder` zwykłą aktualizacją planu (`dayOrderChanges`). Planów gotowych nie da się przestawiać.
4. **Ekran Start.** Z aktywnym planem pokazuje tylko ten plan: wszystkie dni po kolei, każdy do rozpoczęcia, zalecany oznaczony „Zalecany dziś”; zastępuje szybki start z ulubionych (ADR 056). Bez aktywnego planu szybki start zostaje, z podpowiedzią, by ustawić aktywny plan.
5. **Ulubione.** Plan z dniami ma jedną gwiazdkę; dodaje do ulubionych albo usuwa z nich każdy dzień (tabela ulubionych zostaje per wiersz, więc stare buildy widzą każdy dzień jako ulubiony). Plan z dniami jest ulubiony, gdy dowolny dzień jest, i zostaje w jednej sekcji listy.

Zasady są w `planDays.ts` obu klientów, sprawdzane przez `shared/parity/planDays.json` (`active`).

## Konsekwencje

- Oba klienty pokazują ten sam aktywny plan; apka działa offline i wysyła zmianę przez kolejkę.
- Usunięty aktywny plan po prostu znika ze Startu; nic nie czyści klucza.
- **Zabezpieczenie:** `shared/parity/planDays.json`, `auth.schema.test.ts`, `sync.service.test.ts`, testy ekranów planów i Startu w obu klientach.
