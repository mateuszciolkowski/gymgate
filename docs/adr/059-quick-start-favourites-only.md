---
paths: [frontend/src/utils/homeHints.ts, mobile/src/domain/homeHints.ts, frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, shared/parity/homeHints.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR 059 — Start Quick Start Shows Favourite Plans Only

## Context

ADR 056 put "Zacznij trening" on Start with up to three plans (favourites, else the user's own), plus "Pusty trening" and "Wszystkie plany". The owner said (20.12.2026) that this spot is only a quick action for favourites: no empty workout or all-plans buttons, and nothing at all for a user without favourites.

## Decision

1. "Zacznij trening" on Start lists only favourite plans (up to three, the one done longest ago first, as in ADR 056).
2. No "Pusty trening" and no "Wszystkie plany" there; the + (Trenuj) button and the Plany tab cover them.
3. No favourite plans: the section is not shown. The user's own plans are no longer a fallback.
4. Supersedes ADR 056 points 2 (the quick start part) and 3 (the fallback); the rest of ADR 056 stays.

## Alternative considered

Keeping the own-plans fallback so Start is never empty: the owner wants the section to mean "my favourites" and nothing else.

## Consequences

- Start is shorter; starring a plan is how it gets a one-tap start.
- **Guardrail:** `shared/parity/homeHints.json` (`quickStart`, "no favourites: nothing") and `HomeScreen.test.tsx` in both clients.

<!-- PL -->

# ADR 059 — Szybki start na Start pokazuje tylko ulubione plany

## Kontekst

ADR 056 dał na Start „Zacznij trening” z maksymalnie trzema planami (ulubione, a bez nich własne) oraz „Pusty trening” i „Wszystkie plany”. Właściciel powiedział (20.12.2026), że to miejsce to tylko szybka akcja dla ulubionych: bez przycisków pustego treningu i wszystkich planów, a gdy ktoś nie ma ulubionych, nic się tam nie pokazuje.

## Decyzja

1. „Zacznij trening” na Start pokazuje tylko ulubione plany (do trzech, najdawniej robiony pierwszy, jak w ADR 056).
2. Bez „Pusty trening” i „Wszystkie plany”; obsługują to przycisk + (Trenuj) i zakładka Plany.
3. Brak ulubionych planów: sekcji nie ma. Własne plany nie są już zastępstwem.
4. Zastępuje punkty 2 (część o szybkim starcie) i 3 (zastępstwo) ADR 056; reszta ADR 056 zostaje.

## Rozważona alternatywa

Zostawić zastępstwo własnymi planami, żeby Start nigdy nie był pusty: właściciel chce, żeby sekcja znaczyła „moje ulubione” i nic więcej.

## Konsekwencje

- Start jest krótszy; gwiazdka przy planie daje mu start jednym dotknięciem.
- **Guardrail:** `shared/parity/homeHints.json` (`quickStart`, „no favourites: nothing”) i `HomeScreen.test.tsx` w obu klientach.
