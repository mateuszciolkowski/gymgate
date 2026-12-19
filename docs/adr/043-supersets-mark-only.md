---
paths: [frontend/src/utils/superset.ts, mobile/src/domain/superset.ts, shared/parity/superset.json, backend/prisma/migrations/20261219120000_add_supersets/migration.sql]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-043 – Supersets Are a Mark on Two Exercises, Defined in the Plan

## Context

Feedback #341 asked for supersets (A1/A2), e.g. for full-body plans and antagonist pairs. The owner decided "tylko oznaczenie" (only a mark) and on 19.12.2026 approved a UI design. Both clients and installed app builds must keep working, and sets must be saved as before.

## Decision

1. **Data.** A nullable `supersetGroup` (text) on `workout_plan_items` and `workout_items`; the two exercises of a pair share one id. Additive migration; the existing sync trigger already logs both tables. Plans take `supersetGroups` (exerciseId → id, each id on exactly two exercises), omitted on an update = kept for the exercises that stay (older builds never wipe it). Items take `supersetGroup` (null unlinks) on add and update, REST and sync push alike; the pull returns both.
2. **A pair** is any two items with the same id that no other item has (`superset.ts`, identical in both clients, fixture `shared/parity/superset.json`). In a workout the second one is shown right after the first wherever it was added, both in one frame, labelled A1/A2 (B1/B2…) instead of the position numbers. In the plan editor a pair is two neighbours: a reorder or removal that splits it drops it.
3. **Defined in the plan.** The plan editor has "⇄ Połącz w superserię z następnym" between neighbours; a pair is framed with the "⇄ SUPERSERIA" pill and a "Rozłącz" pill.
4. **Carried into the workout.** Adding to a workout of the plan any exercise (or alternative) that the plan pairs adds both at once (`exercisesToAdd`), framed as "⇄ ZALECANA SUPERSERIA". We chose adding both immediately over a "+ Dodaj A2" button in the frame: one tap fewer, and the owner's design has no extra buttons; an unwanted exercise is removed with the usual "Usuń ćwiczenie".
5. **Made in the workout.** "⇄ Połącz w superserię" in the exercise "⋯" menu opens "Superseria": an exercise of this workout, one of the plan not added yet, or "+ Dodaj nowe ćwiczenie". Such a pair lives only on the workout items and never changes the plan; "Rozłącz superserię" undoes it.
6. **Rest timer** (when on): not started after a set of the first exercise of a pair, started after a set of the second. Sets, stats and order are unchanged; no automatic scrolling.

## Alternative considered

- A rounds mode that walks A1 → A2 → A1 automatically: more UI and state for a feature the owner wanted as a mark.
- Saving a pair made in a workout back into its plan: the plan would change outside the plan editor, which the owner ruled out.
- `supersetWithNext` boolean: breaks silently on reorder, and a workout pair need not be neighbours.
- A separate superset table: more sync entities for one value per row.

## Consequences

- Older app builds ignore the column; a plan edited on them keeps its pairs, and a workout shows the exercises without a frame.
- A pair from the plan is the plan's; a pair made in a workout is only that workout's.
- **Guardrail:** `shared/parity/superset.json` run by both parity suites; `backend/src/modules/plan/supersets.itest.ts` (REST, push, pull, older-build update).

<!-- PL -->

# ADR-043 – Superseria to oznaczenie dwóch ćwiczeń, definiowane w planie

## Kontekst

Zgłoszenie #341 prosiło o superserie (A1/A2), np. do planów FBW i par antagonistycznych. Właściciel zdecydował „tylko oznaczenie”, a 19.12.2026 zaakceptował projekt interfejsu. Oba klienty i zainstalowane wersje apki muszą działać dalej, a serie zapisują się jak wcześniej.

## Decyzja

1. **Dane.** Pole `supersetGroup` (tekst, może być null) na `workout_plan_items` i `workout_items`; dwa ćwiczenia pary mają to samo id. Migracja addytywna; istniejący wyzwalacz synchronizacji już loguje obie tabele. Plany przyjmują `supersetGroups` (exerciseId → id, każde id na dokładnie dwóch ćwiczeniach), pominięte przy edycji = zostaje dla ćwiczeń, które zostają (starsze wersje nigdy go nie kasują). Pozycje przyjmują `supersetGroup` (null rozłącza) przy dodaniu i zmianie, przez REST i sync push tak samo; pull zwraca oba.
2. **Para** to dowolne dwie pozycje z tym samym id, którego nie ma nikt inny (`superset.ts`, identyczny w obu klientach, fixture `shared/parity/superset.json`). W treningu druga stoi zaraz po pierwszej, gdziekolwiek została dodana, obie we wspólnej ramce, ze znacznikami A1/A2 (B1/B2…) zamiast numerów. W edytorze planu para to dwaj sąsiedzi: zmiana kolejności albo usunięcie, które ją rozdziela, usuwa parę.
3. **Definiowana w planie.** Edytor planu ma „⇄ Połącz w superserię z następnym” między sąsiadami; para ma ramkę z pigułką „⇄ SUPERSERIA” i pigułką „Rozłącz”.
4. **Przenoszona do treningu.** Dodanie do treningu z planu ćwiczenia (albo alternatywy), które plan łączy w parę, dodaje od razu oba (`exercisesToAdd`), w ramce „⇄ ZALECANA SUPERSERIA”. Wybraliśmy dodanie obu od razu zamiast przycisku „+ Dodaj A2” w ramce: jedno dotknięcie mniej, a projekt właściciela nie ma dodatkowych przycisków; zbędne ćwiczenie usuwa się zwykłym „Usuń ćwiczenie”.
5. **Tworzona w treningu.** „⇄ Połącz w superserię” w menu „⋯” ćwiczenia otwiera „Superseria”: ćwiczenie z tego treningu, jeszcze niedodane ćwiczenie z planu albo „+ Dodaj nowe ćwiczenie”. Taka para istnieje tylko na pozycjach treningu i nigdy nie zmienia planu; „Rozłącz superserię” ją cofa.
6. **Timer przerwy** (gdy włączony): nie startuje po serii pierwszego ćwiczenia pary, startuje po serii drugiego. Serie, statystyki i kolejność bez zmian; bez automatycznego przewijania.

## Rozważona alternatywa

- Tryb rund, który sam prowadzi A1 → A2 → A1: więcej interfejsu i stanu dla funkcji, którą właściciel chciał jako oznaczenie.
- Zapisywanie pary z treningu do jego planu: plan zmieniałby się poza edytorem planu, czego właściciel nie chce.
- Flaga `supersetWithNext`: po zmianie kolejności psuje się po cichu, a para w treningu nie musi sąsiadować.
- Osobna tabela superserii: więcej encji synchronizacji dla jednej wartości na wiersz.

## Konsekwencje

- Starsze wersje apki ignorują kolumnę; plan edytowany na nich zachowuje pary, a trening pokazuje ćwiczenia bez ramki.
- Para z planu należy do planu; para utworzona w treningu tylko do tego treningu.
- **Strażnik:** `shared/parity/superset.json` w obu zestawach parytetu; `backend/src/modules/plan/supersets.itest.ts` (REST, push, pull, zmiana ze starszej wersji).
