---
paths: [frontend/src/features/exercises/components/ExerciseFilterModal.tsx, frontend/src/features/exercises/components/ExerciseList.tsx, mobile/src/features/exercises/ExerciseFilterModal.tsx, mobile/src/features/exercises/ExerciseList.tsx, frontend/src/utils/muscleLoad.ts, mobile/src/domain/muscleLoad.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 170 — Exercise Filters Behind One Button, With the Body to Tap

Supersedes the picker point of [ADR 034](034-finer-arm-and-calf-muscles.md) for the list filter only; the exercise form keeps that picker.

## Context

The exercise list had a row of filter buttons under the search, and picking a whole part took two taps. The owner wants one icon with the number of set filters.

## Decision

1. **One button beside the search** opens all filters and shows how many are set, as on Historia (ADR 078). Set filters are chips under the search, one per body part; a tap removes one.
2. **In the window** the body drawing and equal tiles show and change the same choice. A tap on a tile picks the whole part, a tap on the body the muscles of that place.
3. **Single muscles** appear only under a picked part. The first tap leaves only that muscle, the next ones add and take away.
4. The main button says how many exercises are left.

## Alternatives considered

- The body alone: small muscles are hard to hit, and a screen reader cannot use it.
- Keeping the chips in a row: more on the screen before anybody wants to filter.

## Consequences

- The filter and the exercise form pick muscles in two different ways.
- **Guardrail:** `ExerciseList.test.tsx` (PWA), `exercises.test.tsx` (app).

<!-- PL -->

# ADR 170 — Filtry ćwiczeń pod jednym przyciskiem, z ciałem do dotykania

Zastępuje punkt o wyborze mięśni z [ADR 034](034-finer-arm-and-calf-muscles.md) tylko w filtrze listy; formularz ćwiczenia zostaje przy tamtym wyborze.

## Kontekst

Lista ćwiczeń miała pod wyszukiwarką rząd przycisków filtrów, a wybór całej partii wymagał dwóch dotknięć. Właściciel chce jednej ikonki z liczbą ustawionych filtrów.

## Decyzja

1. **Jeden przycisk obok wyszukiwarki** otwiera wszystkie filtry i pokazuje, ile ich jest ustawionych, jak w Historii (ADR 078). Ustawione filtry są znacznikami pod wyszukiwarką, po jednym na partię; dotknięcie zdejmuje filtr.
2. **W oknie** rysunek ciała i równe kafelki pokazują i zmieniają ten sam wybór. Dotknięcie kafelka wybiera całą partię, a dotknięcie ciała mięśnie z tego miejsca.
3. **Pojedyncze mięśnie** pojawiają się dopiero pod wybraną partią. Pierwsze dotknięcie zostawia tylko ten mięsień, następne dodają i odejmują.
4. Główny przycisk mówi, ile ćwiczeń zostało.

## Rozważone alternatywy

- Samo ciało: w małe mięśnie trudno trafić, a czytnik ekranu go nie obsłuży.
- Zostawienie rzędu przycisków: więcej na ekranie, zanim ktokolwiek chce filtrować.

## Konsekwencje

- Filtr i formularz ćwiczenia wybierają mięśnie na dwa różne sposoby.
- **Zabezpieczenie:** `ExerciseList.test.tsx` (PWA), `exercises.test.tsx` (apka).
