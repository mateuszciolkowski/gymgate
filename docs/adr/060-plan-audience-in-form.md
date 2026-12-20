---
paths: [backend/src/modules/plan/plan.schema.ts, backend/src/modules/plan/plan.service.ts, backend/src/modules/sync/sync.schema.ts, frontend/src/features/plans/components/PlanFormScreen.tsx, mobile/src/features/plans/PlanFormScreen.tsx, mobile/src/db/repositories/plans.ts]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR 060 — Every Plan Has a "Dla kogo" Option in the Plan Form

## Context

ADR 058 added `WorkoutPlan.audience` (MALE / FEMALE / UNISEX, NULL = UNISEX) for built-in plans, set only by a migration and the seed; open question OQ-5 asked whether the plan form should set it. The owner answered (20.12.2026): "z pozycji planu chcę, by była możliwość ustawienia płci", and then "przy własnych też — to ma być po prostu opcja dla każdego planu do ustalenia".

## Decision

1. **Who sees it.** The plan form (both clients) has compact "Dla kogo: Mężczyzna / Kobieta / Uniseks" chips for every plan: a user's own plans, and built-in plans for an admin. Uniseks is selected for a new plan and for a plan without an audience.
2. **API.** `POST /api/plans`, `PUT /api/plans/{id}` and the push operations `plan.create` / `plan.update` take an optional `audience` (additive), with the same permission as the rest of the edit (owner; admin for built-in plans). An omitted `audience` keeps the stored value, so older app builds that never send it cannot reset it to NULL.
3. **Copies.** A copy (`POST /api/plans/{id}/duplicate`, push `plan.duplicate`, "Utwórz własny plan") keeps the source's audience; the app copies it locally too. This replaces "the copy has no audience" from ADR 058.
4. **No migration.** The column already exists in the server and the app database (ADR 058).

## Alternative considered

- Admin-only chips for built-in plans: the first reading of the owner's answer, changed by the owner the same day.
- Rejecting `audience` on some plans: every plan may carry it now, so there is nothing to reject.

## Consequences

- An own plan's audience is shown in its form only; the "Gotowe" filter still applies to built-in plans.
- **Guardrail:** `plan.service.test.ts` and `plan.schema.test.ts` ("audience (ADR 060)"), `plan-templates.itest.ts` (backend); `PlanFormScreen.test.tsx` (PWA); `plans.test.tsx` and `repositories.test.ts` (app).

<!-- PL -->

# ADR 060 — Każdy plan ma opcję „Dla kogo” w formularzu planu

## Kontekst

ADR 058 dodał `WorkoutPlan.audience` (MALE / FEMALE / UNISEX, NULL = UNISEX) dla planów wbudowanych, ustawiany tylko przez migrację i seed; otwarte pytanie OQ-5 pytało, czy ma go ustawiać formularz planu. Właściciel odpowiedział (20.12.2026): „z pozycji planu chcę, by była możliwość ustawienia płci”, a potem „przy własnych też — to ma być po prostu opcja dla każdego planu do ustalenia”.

## Decyzja

1. **Kto to widzi.** Formularz planu (oba klienty) ma zwarte chipy „Dla kogo: Mężczyzna / Kobieta / Uniseks” przy każdym planie: własnych planach użytkownika i planach wbudowanych u admina. Uniseks jest zaznaczony przy nowym planie i przy planie bez odbiorcy.
2. **API.** `POST /api/plans`, `PUT /api/plans/{id}` i operacje pusha `plan.create` / `plan.update` przyjmują opcjonalne `audience` (addytywnie), z tym samym uprawnieniem co reszta edycji (autor; admin przy planach wbudowanych). Pominięte `audience` zostawia zapisaną wartość, więc starsze wersje aplikacji, które go nie wysyłają, nie wyzerują go do NULL.
3. **Kopie.** Kopia (`POST /api/plans/{id}/duplicate`, push `plan.duplicate`, „Utwórz własny plan”) zachowuje odbiorcę źródła; aplikacja kopiuje go też lokalnie. To zastępuje „kopia nie ma odbiorcy” z ADR 058.
4. **Bez migracji.** Kolumna już istnieje w bazie serwera i aplikacji (ADR 058).

## Rozważone alternatywy

- Chipy tylko dla admina przy planach wbudowanych: pierwsze odczytanie odpowiedzi właściciela, zmienione przez niego tego samego dnia.
- Odrzucanie `audience` przy niektórych planach: teraz każdy plan może go mieć, więc nie ma czego odrzucać.

## Konsekwencje

- Odbiorca planu własnego widać tylko w jego formularzu; filtr „Gotowe” dalej dotyczy planów wbudowanych.
- **Zabezpieczenie:** `plan.service.test.ts` i `plan.schema.test.ts` („audience (ADR 060)”), `plan-templates.itest.ts` (backend); `PlanFormScreen.test.tsx` (PWA); `plans.test.tsx` i `repositories.test.ts` (apka).
