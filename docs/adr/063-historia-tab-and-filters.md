---
paths: [frontend/src/utils/historyFilter.ts, mobile/src/domain/historyFilter.ts, frontend/src/features/workouts/components/HistoryFilters.tsx, mobile/src/features/workouts/HistoryFilters.tsx, frontend/src/features/workouts/components/TrainingsScreen.tsx, mobile/src/features/workouts/TrainingsScreen.tsx, frontend/src/components/navigation/BottomNavigation.tsx, mobile/src/ui/navigation/tabs.ts, shared/parity/historyFilter.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-063 – The Second Tab Is "Historia" With "Treningi | Statystyki", and the Workout List Has Filters

## Context

ADR 057 gave the Treningi tab a "Historia | Statystyki" switch. The owner asked (20.12.2026) for the tab itself to be "Historia" with "Treningi" (completed workouts) and "Statystyki" inside, and for better filtering of the workouts; then that long option lists should be searched, not scrolled.

## Decision

1. The bar tab is "Historia" (both clients); its switch reads "Treningi | Statystyki"; the list screen's title is "Historia". Routes and screen ids stay (`trainings`, `stats`).
2. Above the completed workouts: period chips "Wszystko / Ten miesiąc / 3 miesiące / Ten rok", a search field (workout name, gym, exercise names; case and Polish marks ignored, every word must match) and "Filtry" (with the count of set filters) opening a panel with "Plan" (plus "Bez planu"), "Ćwiczenie" and "Siłownia" (only with more than one gym). "Wyczyść filtry" resets; an empty result says "Brak treningów dla tych filtrów".
3. A panel group shows its 6 most used options; with more it has its own search over all of them; the selected option is always shown.
4. Pure logic in `historyFilter.ts` (`filterHistory`, `historyOptions`, `activeFilterCount`, `visibleOptions`) in both clients; filters are not saved. No backend change.
5. Supersedes the labels in ADR 057 point 1; the rest of ADR 057 holds.

## Alternative considered

- Native selects for plan, exercise and gym: no equivalent in the app; chips with search are the same in both clients.
- Saving the filters: not asked; a fresh list on each visit is less surprising.

## Consequences

- Every completed workout stays reachable by period, plan, exercise, gym or text.
- **Guardrail:** `shared/parity/historyFilter.json` in both parity suites; `TrainingsScreen.test.tsx` in both clients; `BottomNavigation` / `BottomBar` and `TrainingsSwitch` tests for the labels.

<!-- PL -->

# ADR-063 – Druga zakładka to „Historia” z „Treningi | Statystyki”, a lista treningów ma filtry

## Kontekst

ADR 057 dał zakładce Treningi przełącznik „Historia | Statystyki”. Właściciel poprosił (20.12.2026), żeby sama zakładka nazywała się „Historia”, a w środku były „Treningi” (odbyte treningi) i „Statystyki”, oraz o lepsze filtrowanie treningów; potem o to, żeby długie listy opcji dało się przeszukać, a nie przewijać.

## Decyzja

1. Zakładka w pasku to „Historia” (oba klienty); jej przełącznik to „Treningi | Statystyki”; tytuł ekranu listy to „Historia”. Trasy i identyfikatory ekranów zostają (`trainings`, `stats`).
2. Nad ukończonymi treningami: chipy okresu „Wszystko / Ten miesiąc / 3 miesiące / Ten rok”, pole szukania (nazwa treningu, siłownia, nazwy ćwiczeń; bez znaczenia wielkość liter i polskie znaki, każde słowo musi pasować) i „Filtry” (z liczbą ustawionych filtrów) otwierające panel z „Plan” (plus „Bez planu”), „Ćwiczenie” i „Siłownia” (tylko przy więcej niż jednej siłowni). „Wyczyść filtry” resetuje; pusty wynik mówi „Brak treningów dla tych filtrów”.
3. Grupa panelu pokazuje 6 najczęściej używanych opcji; przy większej liczbie ma własne szukanie po wszystkich; wybrana opcja jest zawsze widoczna.
4. Czysta logika w `historyFilter.ts` (`filterHistory`, `historyOptions`, `activeFilterCount`, `visibleOptions`) w obu klientach; filtry nie są zapisywane. Bez zmian w backendzie.
5. Zastępuje nazwy z punktu 1 ADR 057; reszta ADR 057 obowiązuje.

## Rozważona alternatywa

- Natywne listy wyboru planu, ćwiczenia i siłowni: w apce nie ma odpowiednika; chipy z szukaniem są takie same w obu klientach.
- Zapisywanie filtrów: nie było prośby; świeża lista przy każdym wejściu mniej zaskakuje.

## Konsekwencje

- Każdy ukończony trening da się znaleźć po okresie, planie, ćwiczeniu, siłowni albo tekście.
- **Guardrail:** `shared/parity/historyFilter.json` w obu zestawach parytetu; `TrainingsScreen.test.tsx` w obu klientach; testy `BottomNavigation` / `BottomBar` i `TrainingsSwitch` dla nazw.
