---
paths: [frontend/src/features/workouts/components/TrainingsScreen.tsx, mobile/src/features/workouts/TrainingsScreen.tsx, frontend/src/utils/sessionTimeline.ts, mobile/src/domain/sessionTimeline.ts, frontend/src/features/stats/components/StatsExerciseDetailScreen.tsx, mobile/src/features/stats/queries.ts, shared/parity/sessionTimeline.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-22
---

# ADR-084 – The Gym Is Always Visible in the History

Supersedes in part: [ADR 078](078-compact-lists-and-filter-window.md) (point 3: the gym at the end of the row's one line of details) and [ADR 064](064-exercise-session-timeline.md) (point 4: the gym only with several gyms).

## Context

The owner asked for the history to show the gym (#458). It was there, but at the end of the line with the exercises and sets, so on a phone the name was cut off. In an exercise's "Ostatnie sesje" it was missing for everyone who trains at one gym.

## Decision

1. A workout in Historia shows its gym on a line of its own. A workout without a gym has no such line.
2. "Ostatnie sesje" shows the gym on each session that has one, also when it is always the same.
3. A session without a gym shows nothing, not "Bez siłowni".

## Alternatives considered

- Putting the gym before the exercise count: then the counts get cut off.

## Consequences

- A row with a gym is one line taller.
- **Guardrail:** fixture `shared/parity/sessionTimeline.json`, `TrainingsScreen.test.tsx` in both clients.

---

<!-- PL -->

# ADR-084 – Siłownia jest zawsze widoczna w historii

Częściowo zastępuje: [ADR 078](078-compact-lists-and-filter-window.md) (punkt 3: siłownia na końcu jedynej linii szczegółów) i [ADR 064](064-exercise-session-timeline.md) (punkt 4: siłownia tylko przy kilku siłowniach).

## Kontekst

Właściciel poprosił, żeby historia pokazywała siłownię (#458). Była tam, ale na końcu linii z ćwiczeniami i seriami, więc na telefonie nazwa się ucinała. W „Ostatnich sesjach” ćwiczenia nie widział jej nikt, kto trenuje w jednej siłowni.

## Decyzja

1. Trening w Historii pokazuje siłownię w osobnej linii. Trening bez siłowni nie ma tej linii.
2. „Ostatnie sesje” pokazują siłownię przy każdej sesji, która ją ma, także gdy zawsze jest ta sama.
3. Sesja bez siłowni nie pokazuje nic, także nie „Bez siłowni”.

## Rozważane alternatywy

- Siłownia przed liczbą ćwiczeń: wtedy ucina się liczba serii.

## Konsekwencje

- Wiersz z siłownią jest o jedną linię wyższy.
- **Zabezpieczenie:** fixture `shared/parity/sessionTimeline.json`, `TrainingsScreen.test.tsx` w obu klientach.
