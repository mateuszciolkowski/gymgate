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

The PWA has no swipe-to-open; ☰ opens the drawer (D-111). The swipe-to-close resets on `touchcancel`. The native app was not affected: its edge gesture runs only on tab screens, where iOS has no back swipe, and gesture-handler ends a cancelled pan by itself.

## How to detect next time

`NavigationDrawer.test.tsx` ("gestures"). Every touch or pointer drag handles its cancel event, and no PWA gesture starts at the left or right edge. In Playwright, dispatch `touchcancel` after a few `touchmove` events: the mouse and `tap()` never produce it.

---

<!-- PL -->

# Gest PWA przy krawędzi ekranu walczy z cofaniem systemu i nie dostaje touchend

## Objaw

#459 (iPhone, zainstalowana PWA): cofanie palcem „cofało do ekranu wyloguj”, a przy przycisku menu ekran przeskakiwał.

## Przyczyna

„Ekranem wyloguj” była boczna szuflada: otwierała ją strefa 24 px przy lewej krawędzi, a iOS daje zainstalowanej PWA własny gest cofania od tej samej krawędzi. Oba działały naraz. Gdy iOS przejmuje dotyk, strona dostaje `touchcancel` zamiast `touchend`; szuflada obsługiwała tylko `touchend`, więc zostawała w połowie otwarta z tłem na całym ekranie, także po tym, jak cofnięcie zmieniło zakładkę, a „zamknij” nic nie robiło, bo `isOpen` było fałszem.

## Naprawa

PWA nie ma otwierania przeciągnięciem; szufladę otwiera ☰ (D-111). Zamykanie przeciągnięciem resetuje się przy `touchcancel`. Aplikacji natywnej to nie dotyczyło: jej gest krawędzi działa tylko na zakładkach, gdzie iOS nie ma cofania, a gesture-handler sam kończy anulowany gest.

## Jak wykryć następnym razem

`NavigationDrawer.test.tsx` („gestures”). Każde przeciąganie dotykiem lub wskaźnikiem obsługuje swoje zdarzenie anulowania, a żaden gest PWA nie zaczyna się przy lewej ani prawej krawędzi. W Playwright wyślij `touchcancel` po kilku `touchmove`: mysz i `tap()` nigdy go nie wywołują.
