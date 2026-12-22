---
paths: [frontend/src/features/workouts/components/workout-detail/WorkoutItemHeader.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutExerciseList.tsx, frontend/src/features/workouts/components/workout-detail/SetRowEditable.tsx, frontend/src/features/workouts/components/workout-detail/SetEditor.tsx, frontend/src/features/workouts/components/workout-detail/StepField.tsx, mobile/src/features/workouts/WorkoutItemHeader.tsx, mobile/src/features/workouts/WorkoutItemCard.tsx, mobile/src/features/workouts/WorkoutExerciseList.tsx, mobile/src/features/workouts/SetRow.tsx, mobile/src/features/workouts/SetEditor.tsx, mobile/src/features/workouts/StepField.tsx, shared/parity/workoutLine.json, shared/parity/nextExercise.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-22
---

# ADR-080 – In a Workout the Current Exercise Stands Out, the Others Are Rows

Supersedes in part: ADR 076 (the single progress bar that counts only finished exercises).

## Context

A design review showed that every exercise in a workout had the same weight on the screen, "#1" meant both an exercise and a set, a saved set did not look done, and the progress bar stayed at zero until a whole exercise was finished. The owner approved mockups of the screen.

## Decision

1. The open exercise has an accent frame, a larger name, its photo and "⋯". Closed exercises are rows of one card: number or "✓", name, and one line with what is planned, started or done. A superset pair keeps its frame.
2. "⋯" is only on the open exercise. Swapping a later exercise takes one more tap; swiping a closed one still deletes it.
3. A saved set reads "✓ Seria 1 · 67,5 kg × 8" and the whole row opens its editor. The next set is named ("Seria 3") above its choices and in the editor.
4. The editor has − and + on both sides of the value. The two fields stack where they do not fit side by side.
5. The progress bar has one segment per exercise and grows with every set.

## Alternative considered

Wrapping closed neighbours in a shared container: opening an exercise would move its card to another parent and lose an unsaved note. The cards stay siblings and only look joined.

## Consequences

- The line under the name and the bar segments are shared rules: `shared/parity/workoutLine.json`, `parts` in `shared/parity/nextExercise.json`.
- **Guardrail:** `WorkoutExerciseList.test.tsx` and `WorkoutItemCard.test.tsx` (PWA), `WorkoutItemCard.test.tsx` (app).

---

<!-- PL -->

# ADR-080 – W treningu bieżące ćwiczenie się wyróżnia, pozostałe to wiersze

Częściowo zastępuje: ADR 076 (jeden pasek postępu liczący tylko skończone ćwiczenia).

## Kontekst

Przegląd wyglądu pokazał, że każde ćwiczenie w treningu miało na ekranie tę samą wagę, „#1” oznaczało i ćwiczenie, i serię, zapisana seria nie wyglądała na zrobioną, a pasek postępu stał na zerze do końca całego ćwiczenia. Właściciel zatwierdził makiety ekranu.

## Decyzja

1. Otwarte ćwiczenie ma ramkę w kolorze akcentu, większą nazwę, zdjęcie i „⋯”. Zwinięte ćwiczenia to wiersze jednej karty: numer albo „✓”, nazwa i jedna linia z tym, co zaplanowane, zaczęte lub zrobione. Para superserii zachowuje swoją ramkę.
2. „⋯” jest tylko przy otwartym ćwiczeniu. Zamiana dalszego ćwiczenia to jedno stuknięcie więcej; przesunięcie zwiniętego nadal je usuwa.
3. Zapisana seria to „✓ Seria 1 · 67,5 kg × 8”, a cały wiersz otwiera edytor. Następna seria jest podpisana („Seria 3”) nad wyborem i w edytorze.
4. Edytor ma − i + po obu stronach wartości. Pola układają się jedno pod drugim tam, gdzie nie mieszczą się obok siebie.
5. Pasek postępu ma jeden odcinek na ćwiczenie i rośnie po każdej serii.

## Rozważana alternatywa

Wspólny kontener dla sąsiednich zwiniętych ćwiczeń: otwarcie ćwiczenia przenosiłoby jego kartę do innego rodzica i gubiło niezapisaną notatkę. Karty zostają rodzeństwem i tylko wyglądają na połączone.

## Konsekwencje

- Linia pod nazwą i odcinki paska to wspólne zasady: `shared/parity/workoutLine.json`, `parts` w `shared/parity/nextExercise.json`.
- **Zabezpieczenie:** `WorkoutExerciseList.test.tsx` i `WorkoutItemCard.test.tsx` (PWA), `WorkoutItemCard.test.tsx` (apka).
