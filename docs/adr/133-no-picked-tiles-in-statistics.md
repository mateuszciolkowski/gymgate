---
paths: [frontend/src/features/stats/components/StatsScreen.tsx, mobile/src/features/stats/StatsScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 133 — Statistics Have No Tiles to Pick

Supersedes point 1 of ADR 112, points 1–3 of ADR 062, and what ADR 045, 053 and 061 say about the tiles.

## Context

The owner: the three fields to pick in Statystyki make no sense (#635). The same screen shows the streak, the month, the year and the records right below.

## Decision

1. "Twoje osiągnięcia" with its three tiles and the picker is removed from both clients, with its code.
2. The body weight is logged on Start and in "Twoja waga". "Zapisywanie wagi" works as before.
3. A choice saved on a device is no longer read.

## Alternatives considered

- Fixed tiles without the picker: they repeat what stands right below.

## Consequences

- "Najdłuższa seria tygodni", "Ulubione ćwiczenie miesiąca", "Do celu" and the month's time and records are not shown on Statystyki any more.
- **Guardrail:** `weightTracking` in both parity suites (`shared/parity/bodyWeight.json`).

---

<!-- PL -->

# ADR 133 — Statystyki nie mają kafelków do wyboru

Zastępuje punkt 1 ADR 112, punkty 1–3 ADR 062 oraz to, co o kafelkach mówią ADR 045, 053 i 061.

## Kontekst

Właściciel: trzy pola do wyboru w Statystykach nie mają sensu (#635). Ten sam ekran zaraz niżej pokazuje serię, miesiąc, rok i rekordy.

## Decyzja

1. „Twoje osiągnięcia” z trzema kafelkami i wyborem znikają z obu klientów, razem z kodem.
2. Wagę ciała wpisuje się na Starcie i w „Twoja waga”. „Zapisywanie wagi” działa jak dotąd.
3. Wybór zapisany na urządzeniu nie jest już czytany.

## Rozważone alternatywy

- Stałe kafelki bez wyboru: powtarzają to, co stoi zaraz niżej.

## Konsekwencje

- „Najdłuższa seria tygodni”, „Ulubione ćwiczenie miesiąca”, „Do celu” oraz czas i rekordy miesiąca nie są już pokazywane w Statystykach.
- **Zabezpieczenie:** `weightTracking` w obu zestawach parytetu (`shared/parity/bodyWeight.json`).
