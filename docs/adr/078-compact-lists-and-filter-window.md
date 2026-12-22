---
paths: [frontend/src/features/exercises/components/ExerciseRow.tsx, frontend/src/features/workouts/components/HistoryFilters.tsx, frontend/src/features/workouts/components/TrainingsScreen.tsx, frontend/src/components/ui/SearchField.tsx, mobile/src/features/exercises/ExerciseCard.tsx, mobile/src/features/workouts/HistoryFilters.tsx, mobile/src/features/workouts/TrainingsScreen.tsx, mobile/src/ui/SearchField.tsx, shared/parity/exerciseResult.json, shared/parity/historyFilter.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-22
---

# ADR-078 – Ćwiczenia and Historia Are Compact Lists, Filters Are One Window

Supersedes in part: ADR 063 (points 2 and 3: the filter panel over the list and its groups of six chips).

## Context

A design review showed fewer than three exercises and about four workouts per phone screen, because every item was a tall card. The filter panel opened inside the list, pushed the workouts down, and listed exercises as chips with "more" and a search of its own. The owner approved mockups of both screens and asked for a more polished filter screen.

## Decision

1. The Ćwiczenia tab has one line per exercise: photo, name, main body parts and equipment; on the right the last result and the record. The accent colour means only that the last result is the record. The description is on the exercise's own screen. The picker in a workout or plan keeps its cards.
2. "Nowe" on Ćwiczenia is a secondary button, because adding an exercise is rare.
3. Historia groups workouts by month (the phone's time zone), one line each: day, weekday, name, exercises, sets, gym, duration. A workout in progress is a single line above; Start keeps the larger card.
4. "Filtruj" opens a window: search, period, and one row each for exercise, plan and gym (gym only with two or more). A row opens its list as a second step in the same window, with a search field from eight options. Every choice works at once and the button counts the results.
5. Set filters are chips above the list; a tap removes one. "Wyczyść" removes all.
6. The "Treningi | Statystyki" switch has no accent fill in the classic themes. Search fields share one component, 48 px high.

## Alternative considered

Choices that wait for "Zastosuj": one more tap, and no way to see the count while choosing. Chips for every exercise stay short only with a few exercises.

## Consequences

- Rules shared by both clients live in `shared/parity/historyFilter.json` and `shared/parity/exerciseResult.json`.
- `Modal` has `onBack` for a second step: the arrow, Escape and back return to the first step before the window closes.
- **Guardrail:** `TrainingsScreen.test.tsx` in both clients, `ExerciseList.test.tsx` (PWA), `exercises.test.tsx` (app).

---

<!-- PL -->

# ADR-078 – Ćwiczenia i Historia to zwarte listy, filtry to jedno okno

Częściowo zastępuje: ADR 063 (punkty 2 i 3: panel filtrów nad listą i jego grupy po sześć chipów).

## Kontekst

Przegląd wyglądu pokazał mniej niż trzy ćwiczenia i około czterech treningów na ekranie telefonu, bo każda pozycja była wysoką kartą. Panel filtrów otwierał się wewnątrz listy, spychał treningi w dół, a ćwiczenia pokazywał jako chipy z „więcej” i osobnym szukaniem. Właściciel zatwierdził makiety obu ekranów i poprosił o dopracowanie ekranu filtrów.

## Decyzja

1. Zakładka Ćwiczenia ma jeden wiersz na ćwiczenie: zdjęcie, nazwa, główne partie i sprzęt; po prawej ostatni wynik i rekord. Kolor akcentu oznacza tylko, że ostatni wynik jest rekordem. Opis jest na ekranie ćwiczenia. Wybór ćwiczenia w treningu i planie zostaje przy kartach.
2. „Nowe” w Ćwiczeniach to przycisk drugorzędny, bo ćwiczenie dodaje się rzadko.
3. Historia grupuje treningi po miesiącach (strefa czasowa telefonu), po jednym wierszu: dzień, dzień tygodnia, nazwa, ćwiczenia, serie, siłownia, czas. Trening w toku to jeden wiersz nad listą; Start zachowuje większą kartę.
4. „Filtruj” otwiera okno: szukanie, okres i po jednym wierszu na ćwiczenie, plan i siłownię (siłownia od dwóch). Wiersz otwiera swoją listę jako drugi krok w tym samym oknie, z polem szukania od ośmiu pozycji. Każdy wybór działa od razu, a przycisk liczy wyniki.
5. Włączone filtry to chipy nad listą; dotknięcie usuwa jeden. „Wyczyść” usuwa wszystkie.
6. Przełącznik „Treningi | Statystyki” nie ma wypełnienia akcentem w motywach klasycznych. Pola szukania mają jeden komponent o wysokości 48 px.

## Rozważana alternatywa

Wybory czekające na „Zastosuj”: jedno stuknięcie więcej i brak liczby wyników w trakcie wybierania. Chipy dla każdego ćwiczenia są krótkie tylko przy kilku ćwiczeniach.

## Konsekwencje

- Zasady wspólne dla obu klientów są w `shared/parity/historyFilter.json` i `shared/parity/exerciseResult.json`.
- `Modal` ma `onBack` dla drugiego kroku: strzałka, Escape i „wstecz” wracają do pierwszego kroku, zanim okno się zamknie.
- **Zabezpieczenie:** `TrainingsScreen.test.tsx` w obu klientach, `ExerciseList.test.tsx` (PWA), `exercises.test.tsx` (apka).
