---
paths: [frontend/src/features/workouts/components/workout-detail/SwipeToDelete.tsx, frontend/src/features/workouts/components/workout-detail/useUndoableSetDelete.ts, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, frontend/src/features/workouts/components/workout-detail/SetRowEditable.tsx, mobile/src/features/workouts/SwipeToDelete.tsx, mobile/src/features/workouts/useUndoableSetDelete.ts, mobile/src/features/workouts/WorkoutItemCard.tsx, mobile/src/features/workouts/WorkoutScreen.tsx, frontend/src/utils/swipeDelete.ts, mobile/src/domain/swipeDelete.ts, shared/parity/swipeDelete.json]
owner: @mateuszciolkowski
status: superseded
date: 2026-12-12
---

# ADR-015 – A Swipe Reveals a Delete Button; a Tap or a Full Swipe Deletes

Superseded by [ADR 016](016-swipe-collapsed-cards-soft-button.md).

## Context

Supersedes [ADR 014](014-swipe-delete-sets-and-exercises.md). ADR 014 deleted a set or an exercise as soon as the row passed 40% of its width. On 2026-12-12 the owner asked for the behaviour of other apps (iOS lists): the swipe first shows a trash button, and the row is deleted only when that button is tapped or the row is swiped all the way; the movement should also be smoother.

## Decision

- What can be swiped is unchanged from ADR 014: sets and whole exercises in an editable workout, swiping right, in both clients.
- Letting go past half of the 80 px button leaves the row open on a red button with a trash icon. Less than that snaps back.
- Tapping the button, or letting go past 60% of the row's width (full swipe), deletes. The row slides out, its height collapses, and the "Cofnij" toast and deferred write from ADR 014 follow.
- An open row closes on a tap on it, or when another row opens; in the PWA also on a tap anywhere else. An open row also takes a leftward drag, to close it.
- Release animates with an eased curve (PWA) or a spring (app). The app gives one light haptic tick when the drag passes the full-swipe point.
- The decisions live in `swipeIntent` and `swipeRelease`, run by both clients against `shared/parity/swipeDelete.json`.

## Alternative considered

- Keep the 40% threshold and only smooth the animation: the owner wanted the button step, as in other apps.
- Swipe left as in iOS Mail: the sets already swipe right, and one direction is easier to learn (ADR 014).

## Consequences

- A delete always needs either a deliberate tap or a long swipe, so accidental deletes become rare; the undo toast stays as a second safety net.
- In the app a tap outside an open row (other than on another row) does not close it.
- **Guardrail:** the `release` and `intent` cases in `shared/parity/swipeDelete.json` (both parity suites), `SwipeDeleteSets.test.tsx` (PWA) and `swipeDeleteSets.test.tsx` (app).

---

<!-- PL -->

# ADR-015 – Przesunięcie odsłania przycisk usuwania; usuwa tapnięcie albo pełne przesunięcie

Zastąpione przez [ADR 016](016-swipe-collapsed-cards-soft-button.md).

## Kontekst

Zastępuje [ADR 014](014-swipe-delete-sets-and-exercises.md). W ADR 014 seria lub ćwiczenie usuwało się, gdy tylko wiersz przekroczył 40% szerokości. 2026-12-12 właściciel poprosił o zachowanie jak w innych aplikacjach (listy w iOS): przesunięcie najpierw pokazuje przycisk z koszem, a wiersz znika dopiero po tapnięciu tego przycisku albo po przesunięciu do końca; ruch ma też być płynniejszy.

## Decyzja

- Co da się przesuwać, zostaje jak w ADR 014: serie i całe ćwiczenia w treningu, który można edytować, w prawo, w obu klientach.
- Puszczenie za połową przycisku o szerokości 80 px zostawia wiersz otwarty na czerwonym przycisku z koszem. Mniej wraca na miejsce.
- Tapnięcie przycisku albo puszczenie za 60% szerokości wiersza (pełne przesunięcie) usuwa. Wiersz wyjeżdża, jego wysokość się zwija, a dalej działa pasek „Cofnij” i odroczony zapis z ADR 014.
- Otwarty wiersz zamyka się po tapnięciu w niego albo gdy otworzy się inny; w PWA także po tapnięciu gdziekolwiek indziej. Otwarty wiersz przyjmuje też przeciągnięcie w lewo, żeby go zamknąć.
- Po puszczeniu wiersz dojeżdża po krzywej z wygładzeniem (PWA) albo na sprężynie (apka). Apka daje jedno lekkie stuknięcie wibracji, gdy przeciąganie mija punkt pełnego przesunięcia.
- Decyzje są w `swipeIntent` i `swipeRelease`, oba klienty sprawdzają je na `shared/parity/swipeDelete.json`.

## Rozważana alternatywa

- Zostawić próg 40% i tylko wygładzić animację: właściciel chciał kroku z przyciskiem, jak w innych aplikacjach.
- Przesunięcie w lewo jak w Poczcie iOS: serie już przesuwa się w prawo, a jeden kierunek łatwiej zapamiętać (ADR 014).

## Konsekwencje

- Usunięcie zawsze wymaga świadomego tapnięcia albo długiego przesunięcia, więc przypadkowe usunięcia będą rzadkie; pasek „Cofnij” zostaje jako drugie zabezpieczenie.
- W apce tapnięcie poza otwartym wierszem (poza innym wierszem) go nie zamyka.
- **Zabezpieczenie:** przypadki `release` i `intent` w `shared/parity/swipeDelete.json` (oba zestawy parytetu), `SwipeDeleteSets.test.tsx` (PWA) i `swipeDeleteSets.test.tsx` (apka).
