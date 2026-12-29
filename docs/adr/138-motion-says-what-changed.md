---
paths: [frontend/src/utils/motion.ts, frontend/src/hooks/useMarkSlide.ts, frontend/src/hooks/useSortableRow.ts, frontend/src/components/app/ScreenSlide.ts, frontend/src/features/workouts/components/workout-detail/useSetMotion.ts, mobile/src/ui/motion.tsx, shared/parity/recordSet.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 138 — Motion Says What Changed

Replaces the line of DESIGN.md "150 ms per change, no choreography".

## Context

The owner wants subtle, nice animations in the whole app (#613) and accepted 16 of them in a preview. Until now a change was shown in one step, and the windows of the PWA had no motion at all.

## Decision

1. Each animation says one thing: what was saved, what is done, where a thing went. The 16 places: a saved set, a finished exercise, the end of a workout, the week goal, screens, windows, delete and undo, − and +, a record during the workout, the rest, Start, muscle bars, lifted kilograms, the bottom bar, kg/lb, dragging.
2. Only position, scale and opacity move. A tap and a save never wait for an animation.
3. A change takes up to 300 ms. The end of a workout, a record and numbers in Statystyki may take up to a second.
4. Rows already on the screen stay still; only what a tap has just changed moves. The week goal plays once a week on a device.
5. With "reduce motion" on, everything changes at once.
6. Colours and shapes come from the theme: the mark of the bottom bar travels as the theme draws it (fill, dot, line, plate). Themes that only coloured the tab have a quiet pill behind it.
7. A record shows on its set while the workout is in progress, by the rule of the history (`recordSetIndex`).

## Alternatives considered

- An animation library in the PWA: the browser does it by itself.
- View transitions of the browser for screens: they delay the change of the state by a frame, and the screens depend on several states changing together.

## Consequences

- One file per client holds the curves and helpers: `utils/motion.ts` and `ui/motion.tsx`.
- In the app a screen slides as the system does it, and a window closes with the system fade.
- **Guardrail:** `shared/parity/recordSet.json`, `motion.test.tsx` in both clients.

---

<!-- PL -->

# ADR 138 — Ruch mówi, co się zmieniło

Zastępuje w DESIGN.md zdanie „150 ms na zmianę stanu, bez choreografii”.

## Kontekst

Właściciel chce subtelnych, ładnych animacji w całej aplikacji (#613) i zaakceptował 16 z nich w podglądzie. Dotąd zmiana była skokowa, a okna w PWA nie miały żadnego ruchu.

## Decyzja

1. Każda animacja mówi jedną rzecz: co się zapisało, co jest zrobione, gdzie coś trafiło. 16 miejsc: zapisana seria, skończone ćwiczenie, koniec treningu, cel tygodnia, ekrany, okienka, usuwanie i „Cofnij”, − i +, rekord w trakcie treningu, przerwa, Start, paski partii, podniesione kilogramy, dolny pasek, kg/lb, przeciąganie.
2. Rusza się tylko położenie, skala i przezroczystość. Stuknięcie i zapis nigdy nie czekają na animację.
3. Zmiana trwa do 300 ms. Koniec treningu, rekord i liczby w Statystykach mogą trwać do sekundy.
4. Wiersze, które już są na ekranie, stoją; rusza się tylko to, co właśnie zmieniło stuknięcie. Cel tygodnia gra raz na tydzień na urządzeniu.
5. Przy ograniczonym ruchu wszystko zmienia się od razu.
6. Kolory i kształty daje motyw: znacznik dolnego paska jedzie tak, jak motyw go rysuje (wypełnienie, kropka, kreska, talerz). Motywy, które tylko kolorowały zakładkę, mają za nią spokojną pigułkę.
7. Rekord widać przy serii w trakcie treningu, według reguły z historii (`recordSetIndex`).

## Rozważone alternatywy

- Biblioteka do animacji w PWA: przeglądarka robi to sama.
- Przejścia widoków z przeglądarki dla ekranów: opóźniają zmianę stanu o klatkę, a ekrany zależą od kilku stanów zmienianych razem.

## Konsekwencje

- Krzywe i pomocnicze funkcje są w jednym pliku na klienta: `utils/motion.ts` i `ui/motion.tsx`.
- W apce ekran przesuwa się tak, jak robi to system, a okno zamyka się systemowym zanikaniem.
- **Zabezpieczenie:** `shared/parity/recordSet.json`, `motion.test.tsx` w obu klientach.
