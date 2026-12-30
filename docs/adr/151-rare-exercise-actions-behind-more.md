---
paths: [frontend/src/features/workouts/components/workout-detail/WorkoutItemHeader.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutSummaryModal.tsx, mobile/src/features/workouts/WorkoutItemHeader.tsx, mobile/src/features/workouts/WorkoutSummaryModal.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 151 — Rare Actions of an Exercise Wait Behind "Więcej"

Partly supersedes: [ADR 146](146-own-photo-in-the-exercise-menu.md), point 2 (where the entry is).

## Context

The "⋯" menu of an exercise grew to nine entries and filled a phone's screen. After a workout the PWA showed "Gotowe" only below the whole list of exercises. The owner chose both changes from mockups (#634).

## Decision

1. The menu shows history, note, machine, swap and skip or delete. Own photo, measuring in time and the superset wait behind "Więcej", in the same window, with an arrow back.
2. When only one of the rare actions is available, it stands in the menu itself and there is no "Więcej".
3. "Anuluj" is gone: the window has its close button.
4. In the workout summary only the content scrolls. "Gotowe", "Udostępnij" and "Wróć do treningu" are always in view. The app already worked this way.

## Alternative considered

- Everything in one list: nothing hidden, but the common entries are hard to find.

## Consequences

- One tap more to the own photo, time and the superset.
- **Guardrail:** `WorkoutItemHeader.test.tsx` and `WorkoutSummaryModal.test.tsx` (PWA), `WorkoutItemCard.test.tsx` (app).

<!-- PL -->

# ADR 151 — Rzadkie akcje ćwiczenia czekają pod „Więcej”

Częściowo zastępuje: [ADR 146](146-own-photo-in-the-exercise-menu.md), punkt 2 (miejsce pozycji).

## Kontekst

Menu „⋯” ćwiczenia urosło do dziewięciu pozycji i zajmowało cały ekran telefonu. Po treningu PWA pokazywało „Gotowe” dopiero pod całą listą ćwiczeń. Właściciel wybrał obie zmiany z makiet (#634).

## Decyzja

1. Menu pokazuje historię, notatkę, maszynę, zamianę oraz pominięcie albo usunięcie. Własne zdjęcie, zapis czasu i superseria czekają pod „Więcej”, w tym samym oknie, ze strzałką powrotu.
2. Gdy dostępna jest tylko jedna rzadka akcja, stoi w samym menu i nie ma „Więcej”.
3. „Anuluj” znika: okno ma przycisk zamykania.
4. W podsumowaniu treningu przewija się tylko treść. „Gotowe”, „Udostępnij” i „Wróć do treningu” są zawsze widoczne. Apka już tak działała.

## Rozważana alternatywa

- Wszystko na jednej liście: nic nie jest schowane, ale częste pozycje trudno znaleźć.

## Konsekwencje

- Jedno dotknięcie więcej do własnego zdjęcia, czasu i superserii.
- **Zabezpieczenie:** `WorkoutItemHeader.test.tsx` i `WorkoutSummaryModal.test.tsx` (PWA), `WorkoutItemCard.test.tsx` (apka).
