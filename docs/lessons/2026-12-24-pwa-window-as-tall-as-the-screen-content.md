---
paths: [frontend/src/features/exercises/components/ExerciseSelectionModal.tsx, frontend/src/components/ui/Modal.tsx, frontend/src/components/layouts/MainLayout.tsx, frontend/src/features/workouts/components/workout-detail/UndoToast.tsx, frontend/src/index.css, frontend/e2e/**]
owner: "@mateuszciolkowski"
date: 2026-12-24
---

# A PWA window inside a screen was as tall as the screen's content, not the phone

## Symptom

On an iPhone the window "Wybierz ćwiczenie" of a plan opened above the top edge with no heading or close button, ended behind the tab bar and its list moved only a few dozen pixels. It got worse with every exercise added; from about five the plan could not be built.

## Root cause

The window was `absolute inset-0` inside the screen, and `.screen-enter` ended its animation with `forwards`, so a `transform` stayed on the screen for good. An element with a `transform` is the containing block of its `absolute` and also its `fixed` children: the window took 90% of the height of the whole plan form. With an empty plan the form is about one screen tall, so it looked almost right. jsdom has no layout, so the unit tests passed.

Found next to it: `md:` looks at the width only, so a phone held sideways got the desktop phone frame; and a box with `overflow: hidden` still scrolls from `focus()` and `scrollIntoView()`, which pushed the whole app up when the set panel was taller than the screen.

## Fix

The window and `UndoToast` are portals to `body` with `fixed`, like `Modal`. `.screen-enter` has no `forwards`. The frame uses the `desk:` variant (wide and tall enough) and `overflow: clip`; the set panel has two columns on a low screen (`low:`). The native app was not affected: there the picker is its own route.

## How to detect next time

`npm run test:layout` in `frontend/` (real browser, local stack) builds a plan of 12 exercises on four phone sizes and measures the windows. `dialogs.test.tsx` checks the portals. A new window uses `Modal` or a portal to `body`; test it on a screen with long content.

---

<!-- PL -->

# Okno PWA wewnątrz ekranu miało wysokość treści ekranu, a nie telefonu

## Objaw

Na iPhonie okno „Wybierz ćwiczenie” w planie otwierało się ponad górną krawędzią, bez nagłówka i przycisku zamknięcia, kończyło się za dolnym paskiem, a lista przesuwała się tylko o kilkadziesiąt pikseli. Z każdym dodanym ćwiczeniem było gorzej; od około pięciu planu nie dało się ułożyć.

## Przyczyna

Okno miało `absolute inset-0` wewnątrz ekranu, a `.screen-enter` kończyło animację z `forwards`, więc `transform` zostawał na ekranie na stałe. Element z `transform` jest blokiem zawierającym dla dzieci `absolute`, a także `fixed`: okno brało 90% wysokości całego formularza planu. Przy pustym planie formularz ma około jednego ekranu, więc wyglądało prawie dobrze. jsdom nie liczy układu, więc testy jednostkowe przechodziły.

Znalezione obok: `md:` patrzy tylko na szerokość, więc telefon trzymany w poziomie dostawał desktopową ramkę telefonu; a element z `overflow: hidden` nadal przewija się przez `focus()` i `scrollIntoView()`, co wypychało całą aplikację w górę, gdy panel serii był wyższy niż ekran.

## Poprawka

Okno i `UndoToast` to portale do `body` z `fixed`, tak jak `Modal`. `.screen-enter` nie ma `forwards`. Ramka używa wariantu `desk:` (dość szeroko i dość wysoko) i `overflow: clip`; panel serii na niskim ekranie ma dwie kolumny (`low:`). Aplikacji natywnej to nie dotyczyło: tam wybór ćwiczenia jest osobną trasą.

## Jak wykryć następnym razem

`npm run test:layout` w `frontend/` (prawdziwa przeglądarka, lokalny stos) układa plan z 12 ćwiczeń na czterech rozmiarach telefonu i mierzy okna. `dialogs.test.tsx` sprawdza portale. Nowe okno używa `Modal` albo portalu do `body`; sprawdź je na ekranie z długą treścią.
