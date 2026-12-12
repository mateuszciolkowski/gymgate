---
paths: [backend/prisma/schema.prisma, backend/src/modules/exercise/exercise.service.ts, backend/src/modules/exercise/exercise.schema.ts, backend/src/modules/sync/sync.schema.ts, backend/src/modules/sync/sync.service.ts, backend/src/modules/sync/sync.pull.repository.ts, mobile/src/db/schema.ts, mobile/src/db/repositories/exercises.ts, frontend/src/utils/primaryMuscles.ts, mobile/src/domain/primaryMuscles.ts, shared/parity/primaryMuscles.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-13
---

# ADR-017 – Exercises Name Their Primary Muscle Groups Next to the Full List

## Context

An exercise has one list of muscle groups (`muscleGroups`), and every group counts the same, so each bench press set adds as much to triceps as to chest (#150). The muscle map (#147, #239, #151) needs to tell the groups an exercise mainly trains from the ones it works on the side. The owner decided on 2026-12-13: a separate field for the primary groups, several allowed (e.g. a deadlift); a set counts 1 for a primary group and 0.5 for a secondary one. Installed app builds cannot be force-updated, so they keep reading and writing `muscleGroups` only.

## Decision

- `Exercise.primaryMuscleGroups` (`MuscleGroup[]`, default empty) is added next to `muscleGroups`; `muscleGroups` stays the full list of groups (primary and secondary). Secondary groups are `muscleGroups` minus the primary ones.
- The migration fills `primaryMuscleGroups` with the first group of every existing exercise, which is the primary one by convention in the built-in exercises.
- Writes (REST and sync push, `exercise.create` / `exercise.update`) take an optional `primaryMuscleGroups`; the server keeps it a non-empty subset of `muscleGroups`: missing on create means the first group; when `muscleGroups` changes without it, the primary groups still in the list are kept, or the first group when none is left. Old builds therefore keep working unchanged.
- Clients read the primary groups through `primaryMuscles(exercise)`, which falls back to the first group when the field is empty (rows not refreshed yet, fixture `primaryMuscles.json`).

## Alternative considered

- First group in the list = primary, no new field: no migration, but only one primary group, and reordering the list in a form would silently change it.
- Replace `muscleGroups` with two lists (primary, secondary): cleaner, but old builds read `muscleGroups` and would lose every secondary group.

## Consequences

- Every exercise row changes once in the migration, so each client pulls all exercises again after the deploy.
- The exercise forms let the user mark the primary groups among the chosen ones.
- **Guardrail:** `exercise.service.test.ts` (subset and defaults), the sync push tests for `exercise.create` / `exercise.update`, and the parity fixture `primaryMuscles.json` in both clients.

---

<!-- PL -->

# ADR-017 – Ćwiczenie wskazuje partie wiodące obok pełnej listy partii

## Kontekst

Ćwiczenie ma jedną listę partii (`muscleGroups`) i każda liczy się tak samo, więc każda seria wyciskania dodaje tricepsowi tyle samo co klatce (#150). Mapa mięśni (#147, #239, #151) musi odróżnić partie, które ćwiczenie głównie trenuje, od tych pracujących pobocznie. Właściciel zdecydował 2026-12-13: osobne pole na partie wiodące, kilka dozwolonych (np. martwy ciąg); seria liczy się 1 dla partii wiodącej i 0,5 dla pobocznej. Zainstalowanych wersji apki nie da się wymusić do aktualizacji, więc dalej czytają i zapisują tylko `muscleGroups`.

## Decyzja

- Obok `muscleGroups` dochodzi `Exercise.primaryMuscleGroups` (`MuscleGroup[]`, domyślnie puste); `muscleGroups` zostaje pełną listą partii (wiodących i pobocznych). Poboczne to `muscleGroups` bez wiodących.
- Migracja wpisuje do `primaryMuscleGroups` pierwszą partię każdego istniejącego ćwiczenia, która w ćwiczeniach wbudowanych jest z założenia wiodąca.
- Zapisy (REST i sync push, `exercise.create` / `exercise.update`) przyjmują opcjonalne `primaryMuscleGroups`; serwer pilnuje, żeby był to niepusty podzbiór `muscleGroups`: brak przy tworzeniu oznacza pierwszą partię; gdy `muscleGroups` się zmienia bez niego, zostają wiodące nadal obecne na liście, a gdy żadna nie została, pierwsza partia. Stare wersje działają więc bez zmian.
- Klienci czytają partie wiodące przez `primaryMuscles(exercise)`, które przy pustym polu bierze pierwszą partię (wiersze jeszcze nieodświeżone, fixture `primaryMuscles.json`).

## Rozważana alternatywa

- Pierwsza partia na liście = wiodąca, bez nowego pola: bez migracji, ale tylko jedna wiodąca, a zmiana kolejności w formularzu po cichu by ją zmieniała.
- Zastąpić `muscleGroups` dwiema listami (wiodące, poboczne): czyściej, ale stare wersje czytają `muscleGroups` i straciłyby wszystkie poboczne.

## Konsekwencje

- Migracja zmienia raz każdy wiersz ćwiczenia, więc po wdrożeniu każdy klient pobiera wszystkie ćwiczenia ponownie.
- Formularze ćwiczenia pozwalają zaznaczyć partie wiodące spośród wybranych.
- **Zabezpieczenie:** `exercise.service.test.ts` (podzbiór i wartości domyślne), testy sync push dla `exercise.create` / `exercise.update` i fixture parytetu `primaryMuscles.json` w obu klientach.
