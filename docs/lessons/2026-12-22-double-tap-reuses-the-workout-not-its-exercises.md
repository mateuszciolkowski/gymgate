---
paths: [frontend/src/features/plans/startFromPlan.ts, frontend/src/contexts/data/useWorkoutActions.ts, mobile/src/features/workouts/startFromPlan.ts]
owner: "@mateuszciolkowski"
date: 2026-12-22
---

# A guard on creating the workout did not stop a double tap from adding its exercises twice

## Symptom

Two quick taps on "Rozpocznij trening" in the PWA gave a workout with every plan exercise twice (16 instead of 8). In the app they made two workouts.

## Root cause

`createWorkout` joins parallel calls, so both taps got the same new, still empty workout. The step after it (ADR 076: the plan's exercises go in at the start) ran once per tap, and its "already has exercises" check read the empty object both had. The app writes at once and had no guard, because the button is still there until the new screen opens.

## Fix

The PWA joins the whole start (`startWorkoutFromPlan`), not only its first request. The app opens the workout in progress on a one-tap start (`openOrStartFromPlan`), D-112. Since ADR 083 the exercises are added from the empty workout, and its two buttons are guarded the same way.

## How to detect next time

`startFromPlan.test.ts` ("a second quick tap"), `HomeScreen.test.tsx`, `plans.test.tsx`. When a tap runs several steps, guard the whole action, and `dblclick()` every primary button in a click-through.

---

<!-- PL -->

# Blokada na tworzeniu treningu nie zatrzymała podwójnego dodania jego ćwiczeń

## Objaw

Dwa szybkie dotknięcia „Rozpocznij trening” w PWA dawały trening z każdym ćwiczeniem planu dwa razy (16 zamiast 8). W apce tworzyły dwa treningi.

## Przyczyna

`createWorkout` łączy równoległe wywołania, więc oba dotknięcia dostały ten sam nowy, jeszcze pusty trening. Krok po nim (ADR 076: ćwiczenia planu trafiają do treningu na starcie) wykonał się raz na dotknięcie, a jego sprawdzenie „ma już ćwiczenia” czytało pusty obiekt, który miały oba. Apka zapisuje od razu i nie miała blokady, a przycisk jest widoczny, dopóki nie otworzy się nowy ekran.

## Naprawa

PWA łączy cały start (`startWorkoutFromPlan`), nie tylko jego pierwsze żądanie. Apka przy starcie jednym dotknięciem otwiera trwający trening (`openOrStartFromPlan`), D-112. Od ADR 083 ćwiczenia dodaje się z pustego treningu, a jego dwa przyciski mają taką samą blokadę.

## Jak wykryć następnym razem

`startFromPlan.test.ts` („a second quick tap”), `HomeScreen.test.tsx`, `plans.test.tsx`. Gdy dotknięcie uruchamia kilka kroków, blokuj całą akcję, a przy przeklikiwaniu rób `dblclick()` na każdym głównym przycisku.
