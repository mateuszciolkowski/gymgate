---
paths: [frontend/src/features/workouts/components/workout-detail/SetEditor.tsx, frontend/src/features/workouts/components/workout-detail/NumPad.tsx, frontend/src/features/workouts/components/workout-detail/StepField.tsx, mobile/src/features/workouts/SetEditor.tsx, mobile/src/features/workouts/NumPad.tsx, mobile/src/features/workouts/StepField.tsx, mobile/src/features/workouts/WorkoutScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-23
---

# ADR-094 – A Set Is Typed in One Panel at the Bottom of the Screen

Supersedes in part: [ADR 080](080-current-exercise-stands-out.md) (− and + on the sides of the value).

## Context

The fields and "Zapisz serię" were in the exercise card, the digits at the bottom of the screen. The value was 16 to 18 px and the hand moved between two places. The owner approved a mockup with one panel.

## Decision

1. The editor of a set is one panel at the bottom: "Anuluj", the set number and "kg | lb"; two fields with values of 36 px; − and + under each; the digits; "Zapisz serię" across the full width. "Usuń serię" is there only for a saved set.
2. In the list the edited set is a highlighted row with the values as they change. The screen scrolls it above the panel.
3. The panel stays until the set is saved, cancelled or deleted, also when a field loses focus: the digits go to the field used last. Android back and Escape cancel.
4. On a screen without touch the PWA shows the same panel without digits. In windows up to about 700 px high the keys and fields are smaller, but never under 44 px.
5. What is saved does not change (ADR 085, 087, 091).

## Alternative considered

Moving only "Zapisz serię" to the digits: the values would stay small and away from the hand.

## Consequences

- The panel covers over half of the screen while a set is typed.
- In the app `NumPadProvider` draws the panel above the navigation, so an editor needs it as a parent; without it the panel is drawn in place.
- **Guardrail:** `SetEditor.test.tsx` in both clients, `StepField.test.tsx` and `touchTargets.test.tsx` (PWA).

<!-- PL -->

# ADR-094 – Serię wpisuje się w jednym panelu na dole ekranu

Częściowo zastępuje: [ADR 080](080-current-exercise-stands-out.md) (− i + po bokach wartości).

## Kontekst

Pola i „Zapisz serię” były w karcie ćwiczenia, a cyfry na dole ekranu. Wartość miała 16–18 px, a ręka chodziła między dwoma miejscami. Właściciel zatwierdził makietę z jednym panelem.

## Decyzja

1. Edytor serii to jeden panel na dole: „Anuluj”, numer serii i „kg | lb”; dwa pola z wartościami 36 px; pod każdym − i +; cyfry; „Zapisz serię” na całą szerokość. „Usuń serię” jest tylko przy zapisanej serii.
2. Na liście edytowana seria to wyróżniony wiersz z wartościami na bieżąco. Ekran przewija go nad panel.
3. Panel zostaje do zapisania, anulowania albo usunięcia serii, także gdy pole straci fokus: cyfry idą do ostatnio używanego pola. Wstecz na Androidzie i Escape anulują.
4. Bez ekranu dotykowego PWA pokazuje ten sam panel bez cyfr. W oknach do około 700 px wysokości klawisze i pola są mniejsze, ale nigdy poniżej 44 px.
5. To, co się zapisuje, się nie zmienia (ADR 085, 087, 091).

## Rozważana alternatywa

Przeniesienie samego „Zapisz serię” do cyfr: wartości zostałyby małe i daleko od ręki.

## Konsekwencje

- Panel zakrywa ponad połowę ekranu podczas wpisywania serii.
- W aplikacji panel rysuje `NumPadProvider` nad nawigacją, więc edytor potrzebuje go wyżej w drzewie; bez niego panel rysuje się w miejscu.
- **Zabezpieczenie:** `SetEditor.test.tsx` w obu klientach, `StepField.test.tsx` i `touchTargets.test.tsx` (PWA).
