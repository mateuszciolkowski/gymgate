---
paths: [frontend/src/utils/sessionTimeline.ts, mobile/src/domain/sessionTimeline.ts, frontend/src/features/stats/components/StatsExerciseDetailScreen.tsx, mobile/src/features/stats/StatsExerciseScreen.tsx, mobile/src/features/stats/queries.ts, shared/parity/sessionTimeline.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-064 – "Ostatnie sesje" of an Exercise Is a Month Timeline

## Context

The exercise screen's "Ostatnie sesje" was a flat table of the 8 newest sessions, each listing every set ("90 kg × 8, 90 kg × 8, 90 kg × 8"). The owner asked (20.12.2026) for it to look better, split by month along a vertical axis, with a gym badge when the exercise was done at several gyms.

## Decision

1. Sessions are grouped under month headers ("Grudzień 2026") on a vertical line; each session shows its day ("17 gru") and its sets.
2. Identical consecutive sets are folded: "3 × 8 · 90 kg"; others stay "85 kg × 10"; without weight "2 × 10 powt." / "8 powt.".
3. The dot on the line and a small arrow compare the heaviest set with the previous session: accent and "▲" heavier, error colour and "▼" lighter, neutral when equal or first.
4. A gym badge shows on each session only when the exercise's sessions span more than one gym (gym of the machine, else of the workout, else the home gym, as in #304).
5. 12 sessions at a time, "Pokaż więcej (n)" adds 12; "Najnowsze / Najstarsze" and the gym filter keep working.
6. Logic in `sessionTimeline.ts` (`sessionTimeline`, `foldSets`) in both clients. No backend change.

## Alternative considered

- Keep the table and only fold the sets: the owner asked for the month axis.

## Consequences

- Progress over months reads at a glance; long histories are no longer cut at 8.
- **Guardrail:** `shared/parity/sessionTimeline.json` in both parity suites; `StatsExerciseDetailScreen.test.tsx` (PWA) and `stats.test.tsx` (app).

<!-- PL -->

# ADR-064 – „Ostatnie sesje” ćwiczenia to oś czasu z miesiącami

## Kontekst

„Ostatnie sesje” na ekranie ćwiczenia były płaską tabelą 8 najnowszych sesji, każda z listą wszystkich serii („90 kg × 8, 90 kg × 8, 90 kg × 8”). Właściciel poprosił (20.12.2026), żeby wyglądało to lepiej, z podziałem na miesiące wzdłuż pionowej osi i z badge siłowni, gdy ćwiczenie było robione na kilku siłowniach.

## Decyzja

1. Sesje są pogrupowane pod nagłówkami miesięcy („Grudzień 2026”) na pionowej linii; każda sesja pokazuje dzień („17 gru”) i serie.
2. Kolejne identyczne serie są zwijane: „3 × 8 · 90 kg”; pozostałe zostają „85 kg × 10”; bez ciężaru „2 × 10 powt.” / „8 powt.”.
3. Kropka na linii i mała strzałka porównują najcięższą serię z poprzednią sesją: akcent i „▲” ciężej, kolor błędu i „▼” lżej, neutralnie przy równej albo pierwszej.
4. Badge siłowni jest przy każdej sesji tylko wtedy, gdy sesje ćwiczenia obejmują więcej niż jedną siłownię (siłownia maszyny, inaczej treningu, inaczej domowa, jak w #304).
5. 12 sesji naraz, „Pokaż więcej (n)” dodaje 12; „Najnowsze / Najstarsze” i filtr siłowni działają dalej.
6. Logika w `sessionTimeline.ts` (`sessionTimeline`, `foldSets`) w obu klientach. Bez zmian w backendzie.

## Rozważona alternatywa

- Zostawić tabelę i tylko zwijać serie: właściciel poprosił o oś miesięcy.

## Konsekwencje

- Postęp w miesiącach widać od razu; długa historia nie jest ucinana na 8.
- **Guardrail:** `shared/parity/sessionTimeline.json` w obu zestawach parytetu; `StatsExerciseDetailScreen.test.tsx` (PWA) i `stats.test.tsx` (apka).
