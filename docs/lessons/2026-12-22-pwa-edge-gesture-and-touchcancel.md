---
paths: [frontend/src/components/navigation/NavigationDrawer.tsx, frontend/src/features/workouts/components/workout-detail/SwipeToDelete.tsx]
owner: "@mateuszciolkowski"
date: 2026-12-22
---

# A PWA gesture at the screen edge fights the system's back and gets no touchend

## Symptom

#459 (iPhone, installed PWA): swiping back "went to the logout screen", and around the menu button the screen jumped.

## Root cause

The "logout screen" was the side drawer: a 24 px zone at the left edge opened it, and iOS gives an installed PWA its own back swipe from the same edge. Both ran at once. When iOS takes the touch over, the page gets `touchcancel` instead of `touchend`; the drawer handled only `touchend`, so it stayed half open with its backdrop over the whole screen, also after back had changed the tab, and "close" did nothing because `isOpen` was false.

## Fix

First the PWA lost its swipe-to-open (D-111). The owner then asked for it on every screen (#468, D-121), so it is back with two differences: the strip at the edge calls `preventDefault()` on `touchstart`, which keeps iOS from starting its back swipe (a non-passive native listener; React's `onTouchStart` is passive), and a `touchcancel` puts the drawer back. The swipe-to-close resets on `touchcancel`. The native app was not affected: its edge gesture runs only on tab screens, where iOS has no back swipe, and gesture-handler ends a cancelled pan by itself.

## How to detect next time

`NavigationDrawer.test.tsx` ("gestures"). Every touch or pointer drag handles its cancel event, and a PWA gesture that starts at a screen edge prevents its `touchstart`. Android's back gesture cannot be prevented by a page. In Playwright, dispatch `touchcancel` after a few `touchmove` events: the mouse and `tap()` never produce it.

---

<!-- PL -->

# Gest PWA przy krawędzi ekranu walczy z cofaniem systemu i nie dostaje touchend

## Objaw

#459 (iPhone, zainstalowana PWA): cofanie palcem „cofało do ekranu wyloguj”, a przy przycisku menu ekran przeskakiwał.

## Przyczyna

„Ekranem wyloguj” była boczna szuflada: otwierała ją strefa 24 px przy lewej krawędzi, a iOS daje zainstalowanej PWA własny gest cofania od tej samej krawędzi. Oba działały naraz. Gdy iOS przejmuje dotyk, strona dostaje `touchcancel` zamiast `touchend`; szuflada obsługiwała tylko `touchend`, więc zostawała w połowie otwarta z tłem na całym ekranie, także po tym, jak cofnięcie zmieniło zakładkę, a „zamknij” nic nie robiło, bo `isOpen` było fałszem.

## Naprawa

Najpierw PWA straciła otwieranie przeciągnięciem (D-111). Potem właściciel poprosił o nie na każdym ekranie (#468, D-121), więc wróciło z dwiema różnicami: pasek przy krawędzi woła `preventDefault()` w `touchstart`, przez co iOS nie zaczyna cofania (natywny listener bez `passive`; `onTouchStart` Reacta jest pasywny), a `touchcancel` chowa szufladę. Zamykanie przeciągnięciem resetuje się przy `touchcancel`. Aplikacji natywnej to nie dotyczyło: jej gest krawędzi działa tylko na zakładkach, gdzie iOS nie ma cofania, a gesture-handler sam kończy anulowany gest.

## Jak wykryć następnym razem

`NavigationDrawer.test.tsx` („gestures”). Każde przeciąganie dotykiem lub wskaźnikiem obsługuje swoje zdarzenie anulowania, a gest PWA, który zaczyna się przy krawędzi ekranu, blokuje swój `touchstart`. Gestu cofania w Androidzie strona nie może zablokować. W Playwright wyślij `touchcancel` po kilku `touchmove`: mysz i `tap()` nigdy go nie wywołują.
