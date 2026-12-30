---
paths: [backend/prisma/schema.prisma, frontend/src/utils/timedSets.ts, frontend/src/features/workouts/components/workout-detail/SetEditor.tsx, mobile/src/domain/timedSets.ts, mobile/src/features/workouts/SetEditor.tsx, mobile/src/db/schema.ts, shared/parity/warmUp.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 154 — Warm-up Sets Are Shown but Do Not Count

## Context

A warm-up counted like any set: in the number of sets, the lifted kilograms and sometimes the records (#587). ADR 020 names this gap and ADR 114 only works around it in the hints. The owner wants warm-ups as an option that is off by default.

## Decision

1. **Each set carries `warmUp`,** false by default, on the server and in the app, also through sync.
2. **A switch "Serie rozgrzewkowe"** in Ustawienia → "Podpowiedzi i przerwa", off by default, on the device. When it is on, the panel for typing a set has the switch "Rozgrzewka". A set marked before keeps that switch with the option off.
3. **On the list** a warm-up has "R" in place of the tick and "Rozgrzewka" in place of "Seria N", and takes no number.
4. **It does not count** in records, statistics, charts, kilograms, muscle load, the number of sets, the planned sets or the hints. `workSets` and `repSets` are the one place that leaves it out. In the CSV it stays, with "R" as its number.
5. The app never marks a set by itself. Old workouts stay as they are.

## Alternatives considered

- Marking a clearly lighter first set by itself: a guess that would change records without asking.
- A separate list of warm-ups: a second way to log the same thing.

## Consequences

- An app that was not updated shows a warm-up as a plain set and counts it on that phone; the server's numbers stay right.
- An exercise with only a warm-up can be finished, but does not count as done in the plan.
- The option does not follow the account to another device, the marks do.
- **Guardrail:** `shared/parity/warmUp.json`, `warmUp.itest.ts`, `WarmUpSet.test.tsx` (PWA), `warmUpSet.test.tsx` (app).

<!-- PL -->

# ADR 154 — Serie rozgrzewkowe widać, ale się nie liczą

## Kontekst

Rozgrzewka liczyła się jak zwykła seria: w liczbie serii, podniesionych kilogramach, a czasem w rekordach (#587). ADR 020 nazywa tę lukę, a ADR 114 tylko obchodzi ją w podpowiedziach. Właściciel chce rozgrzewki jako opcji, domyślnie wyłączonej.

## Decyzja

1. **Każda seria ma `warmUp`,** domyślnie fałsz, na serwerze i w apce, także w synchronizacji.
2. **Przełącznik „Serie rozgrzewkowe”** w Ustawienia → „Podpowiedzi i przerwa”, domyślnie wyłączony, na urządzeniu. Po włączeniu panel wpisywania serii ma przełącznik „Rozgrzewka”. Seria oznaczona wcześniej zachowuje go także przy wyłączonej opcji.
3. **Na liście** rozgrzewka ma „R” zamiast ptaszka i „Rozgrzewka” zamiast „Seria N” i nie zajmuje numeru.
4. **Nie liczy się** do rekordów, statystyk, wykresów, kilogramów, obciążenia mięśni, liczby serii, zaplanowanych serii ani podpowiedzi. Pomijają ją w jednym miejscu `workSets` i `repSets`. W CSV zostaje, z „R” zamiast numeru.
5. Aplikacja nigdy sama nie oznacza serii. Stare treningi zostają bez zmian.

## Rozważone alternatywy

- Samodzielne oznaczanie wyraźnie lżejszej pierwszej serii: zgadywanie, które bez pytania zmieniałoby rekordy.
- Osobna lista rozgrzewek: drugi sposób zapisywania tego samego.

## Konsekwencje

- Niezaktualizowana apka pokazuje rozgrzewkę jak zwykłą serię i liczy ją na tym telefonie; liczby na serwerze pozostają poprawne.
- Ćwiczenie z samą rozgrzewką da się zakończyć, ale nie liczy się jako zrobione z planu.
- Opcja nie przechodzi z kontem na inne urządzenie, a oznaczenia przechodzą.
- **Zabezpieczenie:** `shared/parity/warmUp.json`, `warmUp.itest.ts`, `WarmUpSet.test.tsx` (PWA), `warmUpSet.test.tsx` (apka).
