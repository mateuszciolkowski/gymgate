---
paths: [frontend/src/styles/skins/**, frontend/src/features/workouts/components/workout-detail/ActiveWorkoutBar.tsx]
owner: "@mateuszciolkowski"
date: 2026-12-22
---

# A layout change that keeps a gg-* class keeps the skins' old look of it

## Symptom

After the workout's top bar was rebuilt (ADR 076), Grafit, Bursztyn, Granat and Talerze showed a 40–64 px timer that cut the workout's name to "KLATK…". In light Bursztyn the digits had a contrast of 1.49:1. The classic themes looked right.

## Root cause

The timer moved from its own large card into a row, with the class `gg-timer` kept. Four skins still styled that class for the old card (size, a 156 px circle, amber digits meant for a dark card). The change was checked in the default theme only.

## Fix

The skins style `.gg-timer` for the bar and the rules of the removed `.gg-timer-card` are gone.

## How to detect next time

When an element with a `gg-*` class moves or changes size, search `frontend/src/styles/skins/` for that class and look at the screen in one variant of each skin at 375 px. `skins.test.ts` guards the timer.

---

<!-- PL -->

# Zmiana układu, która zostawia klasę gg-*, zostawia też jej dawny wygląd ze skórek

## Objaw

Po przebudowie górnego paska treningu (ADR 076) Grafit, Bursztyn, Granat i Talerze pokazywały zegar wielkości 40–64 px, który ucinał nazwę treningu do „KLATK…”. W jasnym Bursztynie cyfry miały kontrast 1,49:1. Klasyczne motywy wyglądały dobrze.

## Przyczyna

Zegar przeszedł z własnej dużej karty do wiersza, z zachowaną klasą `gg-timer`. Cztery skórki nadal stylowały tę klasę pod dawną kartę (rozmiar, koło 156 px, bursztynowe cyfry na ciemną kartę). Zmiana była sprawdzona tylko w motywie domyślnym.

## Poprawka

Skórki stylują `.gg-timer` pod pasek, a reguły usuniętej `.gg-timer-card` zniknęły.

## Jak wykryć następnym razem

Gdy element z klasą `gg-*` zmienia miejsce lub rozmiar, poszukaj tej klasy w `frontend/src/styles/skins/` i obejrzyj ekran w jednym wariancie każdej skórki na 375 px. Zegara pilnuje `skins.test.ts`.
