---
paths: [frontend/src/utils/superset.ts, mobile/src/domain/superset.ts, shared/parity/superset.json, backend/prisma/migrations/20261219120000_add_supersets/migration.sql]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-043 – Supersets Are Only a Mark on Two Neighbouring Exercises

## Context

Feedback #341 asked for supersets (A1/A2), e.g. for full-body plans and antagonist pairs. The owner decided on 19.12.2026: "tylko oznaczenie" (only a mark). Both clients and installed app builds must keep working, and sets must be saved as before.

## Decision

1. **Data.** A nullable `supersetGroup` (text) on `workout_plan_items` and `workout_items`; the two exercises of a pair share one id. Additive migration; the existing sync trigger already logs both tables. Plans take `supersetGroups` (exerciseId → id, each id on exactly two exercises), omitted on an update = kept for the exercises that stay (older builds never wipe it). Items take `supersetGroup` (null unlinks) on add and update, REST and sync push alike; the pull returns both.
2. **A pair is valid** only when its two exercises are neighbours and no other exercise has the id (`superset.ts`, identical in both clients, fixture `shared/parity/superset.json`). Anything else is shown as no pair, so a reorder or a deleted partner never breaks the screen; the plan editor drops such leftovers on save.
3. **Labels** A1/A2, B1/B2… in order. **Actions** in the exercise "⋯" menu of a workout and in the plan editor: "Połącz z następnym w superserię" (both neighbours outside a pair) and "Rozłącz superserię".
4. **Rest timer** (when on): not started after a set of the first exercise of a pair, started after a set of the second. Sets, stats and order are unchanged; no automatic scrolling.
5. **From the plan:** an exercise added to a workout from its plan (or as an alternative of a plan exercise) takes the plan item's group when the plan pair is valid.

## Alternative considered

- A rounds mode that walks A1 → A2 → A1 automatically: more UI and state for a feature the owner wanted as a mark.
- `supersetWithNext` boolean: breaks silently on reorder and needs both clients to agree on neighbours at write time.
- A separate superset table: more sync entities for one value per row.

## Consequences

- Older app builds ignore the column; a plan edited on them keeps its pairs.
- A pair added in a workout lives only in that workout; it does not change the plan.
- **Guardrail:** `shared/parity/superset.json` run by both parity suites; `backend/src/modules/plan/supersets.itest.ts` (REST, push, pull, older-build update).

<!-- PL -->

# ADR-043 – Superseria to tylko oznaczenie dwóch sąsiednich ćwiczeń

## Kontekst

Zgłoszenie #341 prosiło o superserie (A1/A2), np. do planów FBW i par antagonistycznych. Właściciel zdecydował 19.12.2026: „tylko oznaczenie”. Oba klienty i zainstalowane wersje apki muszą działać dalej, a serie zapisują się jak wcześniej.

## Decyzja

1. **Dane.** Pole `supersetGroup` (tekst, może być null) na `workout_plan_items` i `workout_items`; dwa ćwiczenia pary mają to samo id. Migracja addytywna; istniejący wyzwalacz synchronizacji już loguje obie tabele. Plany przyjmują `supersetGroups` (exerciseId → id, każde id na dokładnie dwóch ćwiczeniach), pominięte przy edycji = zostaje dla ćwiczeń, które zostają (starsze wersje nigdy go nie kasują). Pozycje przyjmują `supersetGroup` (null rozłącza) przy dodaniu i zmianie, przez REST i sync push tak samo; pull zwraca oba.
2. **Para jest ważna** tylko wtedy, gdy jej dwa ćwiczenia sąsiadują i żadne inne ćwiczenie nie ma tego id (`superset.ts`, identyczny w obu klientach, fixture `shared/parity/superset.json`). Wszystko inne pokazuje się jako brak pary, więc zmiana kolejności albo usunięty partner nie psuje ekranu; edytor planu usuwa takie resztki przy zapisie.
3. **Znaczniki** A1/A2, B1/B2… po kolei. **Akcje** w menu „⋯” ćwiczenia w treningu i w edytorze planu: „Połącz z następnym w superserię” (oba sąsiednie ćwiczenia poza parą) i „Rozłącz superserię”.
4. **Timer przerwy** (gdy włączony): nie startuje po serii pierwszego ćwiczenia pary, startuje po serii drugiego. Serie, statystyki i kolejność bez zmian; bez automatycznego przewijania.
5. **Z planu:** ćwiczenie dodane do treningu z planu (albo jako alternatywa ćwiczenia planu) dostaje grupę pozycji planu, gdy para w planie jest ważna.

## Rozważona alternatywa

- Tryb rund, który sam prowadzi A1 → A2 → A1: więcej interfejsu i stanu dla funkcji, którą właściciel chciał jako oznaczenie.
- Flaga `supersetWithNext`: po zmianie kolejności psuje się po cichu i wymaga, by oba klienty zgadzały się co do sąsiadów w chwili zapisu.
- Osobna tabela superserii: więcej encji synchronizacji dla jednej wartości na wiersz.

## Konsekwencje

- Starsze wersje apki ignorują kolumnę; plan edytowany na nich zachowuje pary.
- Para utworzona w treningu istnieje tylko w tym treningu; nie zmienia planu.
- **Strażnik:** `shared/parity/superset.json` w obu zestawach parytetu; `backend/src/modules/plan/supersets.itest.ts` (REST, push, pull, zmiana ze starszej wersji).
