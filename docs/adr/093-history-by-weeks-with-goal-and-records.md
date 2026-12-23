---
paths: [frontend/src/features/workouts/components/TrainingsScreen.tsx, frontend/src/features/workouts/components/HistoryFilters.tsx, frontend/src/utils/historyFilter.ts, frontend/src/utils/workoutSummary.ts, mobile/src/features/workouts/TrainingsScreen.tsx, mobile/src/features/workouts/HistoryFilters.tsx, mobile/src/domain/historyFilter.ts, mobile/src/domain/workoutSummary.ts, shared/parity/historyFilter.json, shared/parity/workoutRecords.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-23
---

# ADR-093 – Historia Shows Weeks With the Goal Result and Records

Supersedes in part: [ADR 078](078-compact-lists-and-filter-window.md) (points 3 and 4: one card per month, the labelled "Filtruj" button).

## Context

The list said when a workout was, but not whether the week met the goal or whether anything improved. The owner approved a mockup of the screen.

## Decision

1. Inside a month the workouts are grouped by week, Monday to Sunday, in the phone's time zone: "Ten tydzień", "14–20 grudnia". A week across two months stands in both, each part with its own rows.
2. A week shows its goal result from all of its finished workouts, by the goal of that week: "2 z 3", "3 z 3, cel zrobiony". With a goal of one it says "2 treningi". With a filter set there is no result, because the list then shows only a part of the week.
3. A workout shows how many exercises had a new best set: higher weight than in every earlier workout, or more reps at that weight, as in the workout summary. The first time with an exercise is not a record.
4. Sorting and filters are icon buttons beside the first month; the filter button carries the number of set filters. The filter window and the chips stay as they were.
5. The screen still has no title of its own (ADR 066).

## Alternative considered

Giving a split week only to one month: the count beside the month's name would then disagree with its rows.

## Consequences

- Records are counted from the workouts on the device, so deleting an old workout can add a record to a later one.
- **Guardrail:** fixtures `historyFilter.json` (`months`) and `workoutRecords.json`; `TrainingsScreen.test.tsx` in both clients.

<!-- PL -->

# ADR-093 – Historia pokazuje tygodnie z wynikiem celu i rekordy

Częściowo zastępuje: [ADR 078](078-compact-lists-and-filter-window.md) (punkty 3 i 4: jedna karta na miesiąc, przycisk z napisem „Filtruj”).

## Kontekst

Lista mówiła, kiedy był trening, ale nie czy tydzień spełnił cel ani czy coś się poprawiło. Właściciel zatwierdził makietę ekranu.

## Decyzja

1. W miesiącu treningi są w tygodniach od poniedziałku do niedzieli, w strefie czasowej telefonu: „Ten tydzień”, „14–20 grudnia”. Tydzień na przełomie miesięcy stoi w obu, każda część ze swoimi wierszami.
2. Tydzień pokazuje wynik celu ze wszystkich swoich zakończonych treningów, według celu z tamtego tygodnia: „2 z 3”, „3 z 3, cel zrobiony”. Przy celu równym jeden pisze „2 treningi”. Z ustawionym filtrem wyniku nie ma, bo lista pokazuje wtedy tylko część tygodnia.
3. Trening pokazuje, w ilu ćwiczeniach padła nowa najlepsza seria: ciężar większy niż w każdym wcześniejszym treningu albo więcej powtórzeń z tym ciężarem, jak w podsumowaniu treningu. Pierwszy raz z ćwiczeniem nie jest rekordem.
4. Sortowanie i filtry to przyciski z ikoną obok pierwszego miesiąca; przycisk filtrów niesie liczbę ustawionych filtrów. Okno filtrów i etykiety zostają bez zmian.
5. Ekran nadal nie ma własnego tytułu (ADR 066).

## Rozważana alternatywa

Dzielony tydzień tylko w jednym miesiącu: liczba przy nazwie miesiąca nie zgadzałaby się wtedy z wierszami.

## Konsekwencje

- Rekordy liczą się z treningów na urządzeniu, więc usunięcie starego treningu może dodać rekord późniejszemu.
- **Zabezpieczenie:** fixture `historyFilter.json` (`months`) i `workoutRecords.json`; `TrainingsScreen.test.tsx` w obu klientach.
