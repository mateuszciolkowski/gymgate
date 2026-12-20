---
paths: [frontend/src/utils/planTabs.ts, mobile/src/domain/planList.ts, frontend/src/utils/workoutDates.ts, mobile/src/domain/workoutDates.ts, shared/parity/planTabs.json, shared/parity/startPlans.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-054 – No Community Plans: Clients Show Only Own and Built-in Plans

## Context

The Plans screen had a third tab, "Społeczność", with other users' public plans, and the plan form had a "Publiczny plan" switch. The owner decided the app will not use community plans (#403) and asked to remove them completely.

## Decision

1. Both clients show only **own** and **built-in** plans: two tabs ("Moje", "Gotowe") on the Plans screen, and the new-workout sheet lists only own and built-in plans, also among favourites (a star on another user's plan no longer brings it back).
2. The "Publiczny plan" switch and the "• Publiczny" badge are gone. The form loads every plan with `isPublic = false`, so saving an own plan makes it private; a global (admin) plan stays public through `isGlobal`.
3. **The backend is unchanged.** `isPublic`, `GET /api/plans?tab=community`, the pull of other users' public plans and the push `isPublic` field stay: installed app builds still read and send them, and a past workout done on another user's public plan still finds its plan (the PWA keeps loading `tab=community` only for that lookup).

## Alternative considered

- Filtering other users' plans out on the server: old app builds would lose plans their past workouts point to, and the sync log would need deletes for them; the clients' filter is enough and costs nothing.
- Dropping the `isPublic` column: forbidden by the additive-contract rule (ADR 006).

## Consequences

- Simpler Plans screen; no way to share a plan with others any more.
- Old app builds keep their "Społeczność" tab until updated; it shows the same data as before.
- **Guardrail:** both parity suites (`planTabs`, `startPlans`), `PlansScreen.test.tsx` and `PlanFormScreen.test.tsx` (PWA), `plans.test.tsx` and `planList.test.ts` (app).

<!-- PL -->

# ADR-054 – Bez planów społeczności: klienci pokazują tylko plany własne i wbudowane

## Kontekst

Ekran Plany miał trzecią zakładkę „Społeczność” z publicznymi planami innych użytkowników, a formularz planu przełącznik „Publiczny plan”. Właściciel zdecydował, że aplikacja nie będzie korzystać z planów społeczności (#403), i poprosił o ich całkowite usunięcie.

## Decyzja

1. Oba klienty pokazują tylko plany **własne** i **wbudowane**: dwie zakładki („Moje”, „Gotowe”) na ekranie Plany, a arkusz nowego treningu pokazuje tylko plany własne i wbudowane, także wśród ulubionych (gwiazdka na cudzym planie już go nie przywraca).
2. Przełącznik „Publiczny plan” i oznaczenie „• Publiczny” zniknęły. Formularz wczytuje każdy plan z `isPublic = false`, więc zapis własnego planu robi go prywatnym; plan globalny (admin) zostaje publiczny przez `isGlobal`.
3. **Backend bez zmian.** `isPublic`, `GET /api/plans?tab=community`, pobieranie cudzych publicznych planów w pull i pole `isPublic` w push zostają: zainstalowane wersje aplikacji nadal je czytają i wysyłają, a dawny trening zrobiony na cudzym publicznym planie dalej znajduje swój plan (PWA ładuje `tab=community` tylko do tego).

## Rozważone alternatywy

- Odfiltrowanie cudzych planów na serwerze: stare wersje aplikacji straciłyby plany, na które wskazują ich dawne treningi, a log synchronizacji potrzebowałby dla nich usunięć; filtr w klientach wystarcza i nic nie kosztuje.
- Usunięcie kolumny `isPublic`: zabronione przez regułę addytywnego kontraktu (ADR 006).

## Konsekwencje

- Prostszy ekran Plany; nie da się już udostępnić planu innym.
- Stare wersje aplikacji mają zakładkę „Społeczność”, dopóki się nie zaktualizują; pokazuje te same dane co wcześniej.
- **Zabezpieczenie:** oba zestawy parytetu (`planTabs`, `startPlans`), `PlansScreen.test.tsx` i `PlanFormScreen.test.tsx` (PWA), `plans.test.tsx` i `planList.test.ts` (apka).
