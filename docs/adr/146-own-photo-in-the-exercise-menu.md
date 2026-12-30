---
paths: [frontend/src/features/exercises/components/ExercisePhotoButton.tsx, frontend/src/features/exercises/components/GymPhoto.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutItemHeader.tsx, mobile/src/features/workouts/ExercisePhotoButton.tsx, mobile/src/features/workouts/GymPhoto.tsx, mobile/src/features/workouts/WorkoutItemHeader.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 146 — The Exercise's Photo Is the Same Everywhere, the Own One Is in the Menu

Partly supersedes: [ADR 105](105-own-photo-of-a-machine.md), point 2.

## Context

The owner wants the example photo to look the same wherever an exercise is shown, and the photo of a machine at a gym to be an extra one, out of the way (#656). In a workout the photo window had a second tab "Moje zdjęcie", so the same thumbnail opened something else than in the catalogue.

## Decision

1. The thumbnail opens the exercise's photos only, the same window in every place. Without photos there is no thumbnail.
2. The own photo has its entry "Moje zdjęcie" in the "⋯" menu of an exercise, in a workout that has a gym. It opens a window of its own.
3. The rest of ADR 105 stays: one photo per person, exercise and gym, private, online only.

## Alternative considered

- "Zdjęcie maszyny" as the name: the photo can also belong to an exercise with a barbell or dumbbells.
- Only for exercises on machines: photos already added to other exercises could no longer be reached.

## Consequences

- One more entry in the menu, and one tap more to the own photo.
- **Guardrail:** `GymPhoto.test.tsx` in both clients.

<!-- PL -->

# ADR 146 — Zdjęcie ćwiczenia jest wszędzie takie samo, własne jest w menu

Częściowo zastępuje: [ADR 105](105-own-photo-of-a-machine.md), punkt 2.

## Kontekst

Właściciel chce, żeby zdjęcie poglądowe wyglądało tak samo wszędzie, gdzie widać ćwiczenie, a zdjęcie maszyny z siłowni było dodatkowe i schowane (#656). W treningu okno zdjęć miało drugą zakładkę „Moje zdjęcie”, więc ta sama miniatura otwierała co innego niż w bazie ćwiczeń.

## Decyzja

1. Miniatura otwiera tylko zdjęcia ćwiczenia, wszędzie to samo okno. Bez zdjęć nie ma miniatury.
2. Własne zdjęcie ma pozycję „Moje zdjęcie” w menu „⋯” ćwiczenia, w treningu z wybraną siłownią. Otwiera osobne okno.
3. Reszta ADR 105 zostaje: jedno zdjęcie na osobę, ćwiczenie i siłownię, prywatne, tylko z internetem.

## Rozważana alternatywa

- Nazwa „Zdjęcie maszyny”: zdjęcie może też dotyczyć ćwiczenia ze sztangą lub hantlami.
- Tylko dla ćwiczeń na maszynach: do zdjęć dodanych już do innych ćwiczeń nie dałoby się wejść.

## Konsekwencje

- Jedna pozycja więcej w menu i jedno dotknięcie więcej do własnego zdjęcia.
- **Zabezpieczenie:** `GymPhoto.test.tsx` w obu klientach.
