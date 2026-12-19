---
paths: [frontend/src/features/stats/components/GymDropdown.tsx, frontend/src/features/stats/components/StatsExerciseDetailScreen.tsx, mobile/src/features/stats/GymDropdown.tsx, mobile/src/features/stats/StatsExerciseScreen.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-044 – Gym Filter on the Exercise Screen Is a Dropdown, Not Chips

Partly supersedes [ADR 040](040-results-per-gym-filter.md), point 2 (the chip row as the control). Which options exist, the default, and what the filter does to the tiles, the Trend and the history stand.

## Context

Owner request (2026-12-19): on the exercise screen, with the "Osiągnięcia", "Trend" and "Historia" sections, the gym choice ("Wszystkie", "FitFabric", other gyms) should be one slightly narrower button that opens downward, where the gym is changed. The chip row grows with every gym and pushes the content down.

## Decision

1. The filter is **one button** with the current choice ("Wszystkie siłownie" or the gym name) and a chevron. It opens a list right under it with the same options: "Wszystkie siłownie" and one per gym (newest session first). Picking an option applies it and closes the list.
2. Still shown only with 2+ gyms, still defaults to "Wszystkie siłownie", and works exactly as in ADR 040 point 2.
3. PWA: a button (`aria-haspopup="listbox"`, `aria-expanded`) and a `listbox` of `option`s (`aria-selected`), closed by Escape or a tap outside. App: a pill with a chevron and an inline list under it (radio rows).
4. Only the exercise screen changes. "Ciężary na siłowniach" keeps its chips (it has no "Wszystkie" and the gyms there are the main navigation of that screen).

## Alternative considered

- Native `<select>` / an action sheet: no styling control in the PWA, and the app's lists are themed rows, not system pickers.
- Chips that scroll sideways: still shows every gym at once and hides the rest off-screen.

## Consequences

- Changing the gym takes two taps instead of one; the screen stays the same height with many gyms.
- **Guardrail:** the "gym filter" tests in `gymResults.test.tsx` (PWA) and `mobile/src/features/stats/stats.test.tsx`.

<!-- PL -->

# ADR-044 – Filtr siłowni na ekranie ćwiczenia to rozwijana lista, nie chipy

Częściowo zastępuje [ADR 040](040-results-per-gym-filter.md), punkt 2 (rząd chipów jako kontrolka). Zestaw opcji, domyślny wybór i działanie filtra na kafelki, Trend i historię zostają.

## Kontekst

Prośba właściciela (2026-12-19): na ekranie ćwiczenia, przy sekcjach „Osiągnięcia”, „Trend” i „Historia”, wybór siłowni („Wszystkie”, „FitFabric”, inne) ma być jednym, lekko węższym przyciskiem rozwijanym w dół, w którym zmienia się siłownię. Rząd chipów rośnie z każdą siłownią i spycha treść w dół.

## Decyzja

1. Filtr to **jeden przycisk** z bieżącym wyborem („Wszystkie siłownie” albo nazwa siłowni) i strzałką. Otwiera pod sobą listę z tymi samymi opcjami: „Wszystkie siłownie” i po jednej na siłownię (najnowszy trening pierwszy). Wybór opcji stosuje ją i zamyka listę.
2. Nadal tylko przy 2+ siłowniach, domyślnie „Wszystkie siłownie”, działa dokładnie jak w ADR 040 pkt 2.
3. PWA: przycisk (`aria-haspopup="listbox"`, `aria-expanded`) i `listbox` z `option` (`aria-selected`), zamykany Escape albo dotknięciem poza listą. Apka: pigułka ze strzałką i lista pod nią (wiersze radio).
4. Zmienia się tylko ekran ćwiczenia. „Ciężary na siłowniach” zostają przy chipach (nie ma tam „Wszystkie”, a siłownie są główną nawigacją tego ekranu).

## Rozważona alternatywa

- Natywny `<select>` / arkusz akcji: w PWA brak kontroli nad wyglądem, a listy w apce to wiersze z motywu, nie systemowe pickery.
- Chipy przewijane w bok: nadal pokazują wszystkie siłownie naraz i chowają resztę poza ekranem.

## Konsekwencje

- Zmiana siłowni to dwa dotknięcia zamiast jednego; ekran ma stałą wysokość przy wielu siłowniach.
- **Zabezpieczenie:** testy „gym filter” w `gymResults.test.tsx` (PWA) i `mobile/src/features/stats/stats.test.tsx`.
