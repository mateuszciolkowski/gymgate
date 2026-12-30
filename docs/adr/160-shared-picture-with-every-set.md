---
paths: [frontend/src/utils/shareCard.ts, frontend/src/utils/shareWorkout.ts, frontend/src/utils/workoutSummary.ts, frontend/src/features/share/SharePanel.tsx, mobile/src/domain/shareCard.ts, mobile/src/domain/workoutSummary.ts, mobile/src/features/workouts/ShareCard.tsx, mobile/src/features/workouts/SharePanel.tsx, shared/parity/shareCard.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 160 — The Shared Picture Shows Every Set

Supersedes point 4 of [ADR 104](104-share-a-workout-as-a-picture.md).

## Context

The picture showed only the best set of an exercise, and nobody saw it before sending. The owner wants the sets and weights on it.

## Decision

1. **Every working set is on the picture**, the weight said once: "80 kg × 8, 8 · 85 kg × 6". Next to it stand the number of sets and "Rekord". Warm-up sets are left out.
2. **The lifted kilograms with the drawing** come first when there are any, then time, exercises and sets.
3. **The height follows the content:** up to ten exercises, from a square to about 9:16, more with long lists of sets. Records stay when there are more. A long list of sets takes two lines, then it is cut after a whole set.
4. **The window shows the picture before it is sent**, above the link, because it works offline and needs no public address.
5. Still no gym, no body weight and no name of the person.

## Alternatives considered

- Two pictures to choose from, short and full: one more question before every sending.
- The notation of the history ("3 × 8 · 80 kg"): mixed with single sets it reads two ways, and the picture is read by people without the app.

## Consequences

- The picture is drawn when the window opens, so on the web the share sheet opens right after the tap, as Safari requires.
- **Guardrail:** `shareCard.json` and `workoutSummary.json` in both parity suites, `WorkoutSummaryModal.test.tsx` and the tests of the share window in both clients.

<!-- PL -->

# ADR 160 — Udostępniane zdjęcie pokazuje każdą serię

Zastępuje punkt 4 [ADR 104](104-share-a-workout-as-a-picture.md).

## Kontekst

Zdjęcie pokazywało tylko najlepszą serię ćwiczenia, a przed wysłaniem nikt go nie widział. Właściciel chce mieć na nim serie i ciężary.

## Decyzja

1. **Na zdjęciu jest każda seria robocza**, ciężar podany raz: „80 kg × 8, 8 · 85 kg × 6”. Obok stoją liczba serii i „Rekord”. Serii rozgrzewkowych nie ma.
2. **Podniesione kilogramy z rysunkiem** są na górze, jeśli jakieś były, potem czas, ćwiczenia i serie.
3. **Wysokość zależy od treści:** do dziesięciu ćwiczeń, od kwadratu do około 9:16, więcej przy długich listach serii. Gdy jest ich więcej, rekordy zostają. Długa lista serii zajmuje dwie linie, potem kończy się na całej serii.
4. **Okno pokazuje zdjęcie przed wysłaniem**, nad linkiem, bo działa ono bez internetu i nie wymaga publicznego adresu.
5. Nadal bez siłowni, masy ciała i imienia.

## Rozważone alternatywy

- Dwa zdjęcia do wyboru, krótkie i pełne: jedno pytanie więcej przed każdym wysłaniem.
- Zapis z historii („3 × 8 · 80 kg”): obok pojedynczych serii czyta się dwojako, a zdjęcie oglądają ludzie bez aplikacji.

## Konsekwencje

- Zdjęcie powstaje przy otwarciu okna, więc w przeglądarce okno udostępniania otwiera się od razu po dotknięciu, czego wymaga Safari.
- **Zabezpieczenie:** `shareCard.json` i `workoutSummary.json` w obu zestawach testów wspólnych reguł, `WorkoutSummaryModal.test.tsx` i testy okna udostępniania w obu klientach.
