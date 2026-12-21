---
paths: [backend/prisma/migrations/20261221120000_add_plan_version_edits/migration.sql, backend/src/modules/plan/plan.history.ts, backend/src/modules/plan/plan.repository.ts, frontend/src/utils/planDays.ts, mobile/src/domain/planDays.ts, frontend/src/features/plans/components/PlanEditScreen.tsx, mobile/src/features/plans/ProgramEditScreen.tsx, shared/parity/planDays.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-21
---

# ADR-069 – A Plan With Days Has One Version; a Day's History Stays Inside a Version

## Context

Versions (ADR 046, 052) belong to a plan row, so in a plan with days (ADR 065) every day had its own "Wersja N" and its own "Utwórz nową wersję". The owner asked (21.12.2026) for versions of the whole plan (v1, v2…); the plan's versions show which exercises each day had in one version and in another; a day's history shows only what changed inside one version. Until now an edit overwrote its version's snapshot, so changes inside a version were not kept anywhere.

## Decision

1. **One version per plan with days**: `programVersion` is its days' highest `currentVersion`. Its card and "Edytuj plan" show "Wersja N"; days show none, and the day form has no version buttons. One-day plans keep ADR 046/052 as they are.
2. **"Utwórz nową wersję planu"** on "Edytuj plan" brings every day to N+1 with the existing per-row new version (`POST /api/plans/:id/versions`, `plan.newVersion`), as many steps as a day needs (`versionBumps`); a day added to a plan at version M > 1 is brought to M right away. Day rows of one plan therefore share version numbers.
3. **"Wersje planu"** loads each day's history and shows the versions newest first: per day its exercises and the change against the version before (added, removed, order) — `programVersionHistory`.
4. **A day's edits inside a version are logged**: the nullable column `workout_plan_versions.edits` (`[{ at, exercises }]`, at most 50). An edit that changes the exercises (ids or order) appends the new list, the first entry being the list the version started with; a rename logs nothing. `GET /api/plans/:id/history` returns `edits` per version. "Historia dnia" shows the current version's steps (`editSteps`). Edits from before this change are not known.
5. Plan versions are not synced (the history is read over REST, the app keeps an offline copy), so no trigger and no sync change. The migration only adds the column.

The rules live in `planDays.ts` of both clients, checked by `shared/parity/planDays.json` (`versions`); the edit log rule is `appendEdit` in `plan.history.ts` (`plan.history.test.ts`, `plan-versions.itest.ts`).

## Consequences

- A new version of a plan with days is several requests (or queued operations); a failure leaves some days ahead, and the next "new version" brings the rest along.
- A day that catches up gets intermediate versions with the same exercises; they have no workouts.
- **Guardrail:** the tests named above and the plan screen tests in both clients.

<!-- PL -->

# ADR-069 – Plan z dniami ma jedną wersję; historia dnia zostaje w obrębie wersji

## Kontekst

Wersje (ADR 046, 052) należą do wiersza planu, więc w planie z dniami (ADR 065) każdy dzień miał własne „Wersja N” i własne „Utwórz nową wersję”. Właściciel poprosił (21.12.2026) o wersje całego planu (v1, v2…); wersje planu pokazują, jakie ćwiczenia miał każdy dzień w jednej wersji, a jakie w innej; historia dnia pokazuje tylko to, co zmieniało się w obrębie jednej wersji. Dotąd edycja nadpisywała zapis wersji, więc zmiany w obrębie wersji nigdzie nie zostawały.

## Decyzja

1. **Jedna wersja planu z dniami**: `programVersion` to najwyższe `currentVersion` jego dni. Karta i „Edytuj plan” pokazują „Wersja N”; dni nie pokazują żadnej, a formularz dnia nie ma przycisków wersji. Plany jednodniowe zostają przy ADR 046/052.
2. **„Utwórz nową wersję planu”** na „Edytuj plan” podnosi każdy dzień do N+1 istniejącą nową wersją wiersza (`POST /api/plans/:id/versions`, `plan.newVersion`), tyle kroków, ile dzień potrzebuje (`versionBumps`); dzień dodany do planu w wersji M > 1 od razu dostaje M. Wiersze dni jednego planu mają więc te same numery wersji.
3. **„Wersje planu”** wczytuje historię każdego dnia i pokazuje wersje od najnowszej: przy każdym dniu jego ćwiczenia i zmianę względem poprzedniej wersji (dodane, usunięte, kolejność) — `programVersionHistory`.
4. **Edycje dnia w obrębie wersji są zapisywane**: kolumna `workout_plan_versions.edits` dopuszczająca NULL (`[{ at, exercises }]`, najwyżej 50). Edycja, która zmienia ćwiczenia (identyfikatory albo kolejność), dopisuje nową listę, a pierwszy wpis to lista z początku wersji; zmiana nazwy niczego nie zapisuje. `GET /api/plans/:id/history` zwraca `edits` przy każdej wersji. „Historia dnia” pokazuje kroki bieżącej wersji (`editSteps`). Edycje sprzed tej zmiany nie są znane.
5. Wersje planów nie są synchronizowane (historia idzie przez REST, apka trzyma kopię offline), więc bez triggera i bez zmian w sync. Migracja tylko dodaje kolumnę.

Zasady są w `planDays.ts` obu klientów, sprawdzane przez `shared/parity/planDays.json` (`versions`); zasada dziennika edycji to `appendEdit` w `plan.history.ts` (`plan.history.test.ts`, `plan-versions.itest.ts`).

## Konsekwencje

- Nowa wersja planu z dniami to kilka żądań (albo operacji w kolejce); błąd zostawia część dni z przodu, a następna „nowa wersja” wyrównuje resztę.
- Dzień, który dogania, dostaje wersje pośrednie z tymi samymi ćwiczeniami; nie mają treningów.
- **Zabezpieczenie:** wymienione testy i testy ekranów planów w obu klientach.
