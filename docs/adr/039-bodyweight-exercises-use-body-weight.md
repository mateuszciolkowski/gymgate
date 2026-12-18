---
paths: [frontend/src/utils/strengthMetrics.ts, mobile/src/domain/strengthMetrics.ts, frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/strengthMetrics.json, shared/parity/progression.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-18
---

# ADR 039 — Bodyweight Exercises Count the Logged Body Weight

## Context

For exercises with equipment "Masa ciała" the weight field holds only the added load, so their 1RM was 0 or meaningless, their record was the first set at 0 kg, and progression never advised adding a load (#304). The owner (2026-12-18) chose: the set's weight stays the added load ("+ obciążenie"); 1RM counts the body weight from the log (ADR 038) on the workout's date; records are reps without a load and the heaviest load with one; progression uses the body weight only for bodyweight exercises, behind the switch "Sugestie korzystają z wagi".

## Decision

- Sets keep storing the added load; 0 means body weight only. No data change.
- 1RM of a bodyweight exercise = Epley(body weight on the workout date + added load, reps); the body weight comes from `weightOn` (ADR 038). A session with no known body weight has no 1RM point; with an empty log the 1RM is not shown.
- Record of a bodyweight exercise: the heaviest added load, more reps on a tie (`bodyweightRecord`).
- Progression: with the switch on (`useBodyWeight`, default true) and a known body weight, the 1RM check of a load step uses body weight + load, so a first load can be advised from 0 kg and a lighter person gets it later. Other equipment ignores the body weight.

## Alternative considered

- 1RM from the added load only: 12.7 kg for +10 kg × 8, meaningless and 0 without a load.
- Scaling the step by body weight for every exercise: body weight says little about how much to add to a barbell or a machine.

## Consequences

- The 1RM of bodyweight exercises changes with the log; an old or missing entry makes it rough, and the stats screen says so.
- Summary/statistics that compare 1RM across exercises still use the added load (unchanged).
- **Guardrail:** parity fixtures `shared/parity/progression.json` (bodyweight cases) and `shared/parity/strengthMetrics.json` (`bodyweight`).

<!-- PL -->

# ADR 039 — Ćwiczenia z masą ciała liczą wpisaną wagę ciała

## Kontekst

Przy ćwiczeniach ze sprzętem „Masa ciała” pole ciężaru trzyma tylko obciążenie, więc ich 1RM było 0 albo bez sensu, rekordem była pierwsza seria z 0 kg, a progres nigdy nie proponował dołożenia obciążenia (#304). Właściciel (2026-12-18) wybrał: ciężar serii zostaje obciążeniem („+ obciążenie”); 1RM liczy wagę ciała z dziennika (ADR 038) z dnia treningu; rekordy to powtórzenia bez obciążenia i największe obciążenie z nim; progres korzysta z wagi tylko przy ćwiczeniach z masą ciała, za przełącznikiem „Sugestie korzystają z wagi”.

## Decyzja

- Serie dalej zapisują obciążenie; 0 to sama masa ciała. Bez zmian danych.
- 1RM ćwiczenia z masą ciała = Epley(waga ciała z dnia treningu + obciążenie, powtórzenia); waga pochodzi z `weightOn` (ADR 038). Sesja bez znanej wagi nie ma punktu 1RM; przy pustym dzienniku 1RM się nie pokazuje.
- Rekord ćwiczenia z masą ciała: największe obciążenie, przy remisie więcej powtórzeń (`bodyweightRecord`).
- Progres: przy włączonym przełączniku (`useBodyWeight`, domyślnie true) i znanej wadze sprawdzenie 1RM kroku liczy wagę + obciążenie, więc pierwsze obciążenie może paść od 0 kg, a lżejsza osoba dostaje je później. Inny sprzęt ignoruje wagę ciała.

## Rozważona alternatywa

- 1RM z samego obciążenia: 12,7 kg dla +10 kg × 8, bez sensu i 0 bez obciążenia.
- Skalowanie kroku wagą ciała dla każdego ćwiczenia: waga ciała mało mówi o tym, ile dołożyć do sztangi czy maszyny.

## Konsekwencje

- 1RM ćwiczeń z masą ciała zmienia się z dziennikiem; stary albo brakujący wpis czyni go przybliżonym, a ekran statystyk to mówi.
- Podsumowania i statystyki porównujące 1RM między ćwiczeniami dalej używają samego obciążenia (bez zmian).
- **Strażnik:** fixture parytetu `shared/parity/progression.json` (przypadki z masą ciała) i `shared/parity/strengthMetrics.json` (`bodyweight`).
