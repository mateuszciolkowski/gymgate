---
paths: [frontend/src/components/layouts/**, frontend/src/components/navigation/BottomNavigation.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutActionBar.tsx, frontend/src/features/workouts/components/workout-detail/SetEditor.tsx]
owner: "@mateuszciolkowski"
date: 2026-12-18
---

# PWA bars laid over the content: the scroll container is <main>, not the page

## Symptom

#345 (desktop, PWA): on the workout screen content hid under the bottom bar ("Dodaj ćwiczenie" / "Zakończ trening") and scrolling felt stiff in a short window.

## Root cause

The app frame is `position: fixed`; the only element that scrolls is MainLayout's `<main>`. The bottom bars are absolutely positioned against the frame, over `<main>`. Three consequences: (1) `<main>` had no `scroll-padding-bottom`, so focus and `scrollIntoView` put elements right at its bottom edge, under the bar; (2) its fixed `pb-24` did not cover the bar plus an iOS safe-area inset; (3) the browser chains a wheel along containing blocks, not the DOM, so a wheel over a bar never reached `<main>` even though the workout bar sits inside it in the DOM (measured with Playwright: 0 px scrolled). Also, padding put on `<body>` (the number pad room) gave no room at all, because the body does not scroll.

## Fix

MainLayout sets both padding and scroll padding of `<main>` to `BOTTOM_BAR_SPACE` (`components/layouts/bottomBar.ts`, safe-area included), and forwards a wheel over an element marked `data-forward-wheel` (both bottom bars) to `<main>`. SetEditor puts the pad room on `<main>`. The app was not affected: its screens pad by `useBarClearance()`.

## How to detect next time

`MainLayout.test.tsx` checks the paddings and the wheel forwarding; `SetEditor.test.tsx` checks the pad room lands on `<main>`. A new floating bar gets `data-forward-wheel`; room or scroll offsets go on `<main>`, never on `body` or `window`.

---

<!-- PL -->

# Paski PWA nałożone na treść: przewija się <main>, nie strona

## Objaw

#345 (desktop, PWA): na ekranie treningu treść chowała się pod dolny pasek („Dodaj ćwiczenie” / „Zakończ trening”), a w niskim oknie przewijanie było oporne.

## Przyczyna

Ramka aplikacji ma `position: fixed`; jedyny przewijany element to `<main>` z MainLayout. Dolne paski są pozycjonowane absolutnie względem ramki, nad `<main>`. Skutki są trzy: (1) `<main>` nie miał `scroll-padding-bottom`, więc fokus i `scrollIntoView` ustawiały elementy tuż przy jego dolnej krawędzi, pod paskiem; (2) stałe `pb-24` nie pokrywało paska razem z dolnym marginesem bezpiecznym iOS; (3) przeglądarka przekazuje kółko myszy wzdłuż bloków zawierających, a nie drzewa DOM, więc kółko nad paskiem nigdy nie docierało do `<main>`, mimo że pasek treningu leży w nim w DOM (zmierzone w Playwright: 0 px przewinięcia). Do tego margines dodawany do `<body>` (miejsce na klawiaturę numeryczną) nie dawał miejsca wcale, bo body się nie przewija.

## Poprawka

MainLayout ustawia `<main>` zarówno padding, jak i scroll padding na `BOTTOM_BAR_SPACE` (`components/layouts/bottomBar.ts`, z marginesem bezpiecznym), i przekazuje do `<main>` kółko nad elementem oznaczonym `data-forward-wheel` (oba dolne paski). SetEditor dodaje miejsce na klawiaturę do `<main>`. Aplikacji to nie dotyczyło: jej ekrany robią odstęp przez `useBarClearance()`.

## Jak wykryć następnym razem

`MainLayout.test.tsx` sprawdza odstępy i przekazywanie kółka; `SetEditor.test.tsx` sprawdza, że miejsce na klawiaturę trafia na `<main>`. Nowy pływający pasek dostaje `data-forward-wheel`; odstępy i przesunięcia przewijania idą na `<main>`, nigdy na `body` ani `window`.
