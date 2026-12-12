---
paths: [frontend/src/features/workouts/components/workout-detail/SwipeToDelete.tsx, frontend/src/features/workouts/components/workout-detail/useUndoableSetDelete.ts, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, frontend/src/features/workouts/components/workout-detail/SetRowEditable.tsx, mobile/src/features/workouts/SwipeToDelete.tsx, mobile/src/features/workouts/useUndoableSetDelete.ts, mobile/src/features/workouts/WorkoutItemCard.tsx, mobile/src/features/workouts/WorkoutScreen.tsx]
owner: @mateuszciolkowski
status: superseded
date: 2026-12-12
---

# ADR-014 – Swipe Right Deletes Sets and Exercises in a Workout, with Undo

Superseded by [ADR 015](015-swipe-reveals-delete-button.md).

## Context

OQ-3 asked which elements besides workout sets should be deleted by swiping right with the "Cofnij" toast (#146, #201). On 2026-12-12 the owner chose the exercise in a workout, swiping right like the sets.

## Decision

- In an editable workout (active, or completed in edit mode) both a set row and a whole exercise card can be swiped right past 40% of the width. Both clients.
- The swiped exercise disappears at once and the toast "Usunięto ćwiczenie" offers "Cofnij" for 5 s. The delete is written when the window ends, when another delete replaces it, when the screen goes away, or by the completion gate before finishing (the same deferred delete as sets: one pending delete, a set or an exercise).
- The innermost swipe wins: swiping a set inside an expanded card deletes only that set. A touch in a text field never starts a swipe (PWA).
- The bin button on the card stays and still asks for confirmation. Plans, plan items, finished workouts and exercises in the library keep their delete buttons.

## Alternative considered

- Swipe left as in iOS Mail: the sets already delete on a right swipe (#146), and one direction across the app is easier to learn.
- Swipe on plans and finished workouts: they cascade on the server and need a longer deferred write; not requested.

## Consequences

- An exercise can be removed in one gesture, and a mistake is undone without a dialog.
- Only one delete is pending at a time: a second swipe commits the first one.
- **Guardrail:** `SwipeDeleteSets.test.tsx` (PWA) and `emptyExercises.test.tsx`, `swipeDeleteSets.test.tsx` (app) cover the exercise swipe, the inner-swipe rule and the completion gate.

---

<!-- PL -->

# ADR-014 – Przesunięcie w prawo usuwa serie i ćwiczenia w treningu, z cofnięciem

Zastąpione przez [ADR 015](015-swipe-reveals-delete-button.md).

## Kontekst

OQ-3 pytało, które elementy poza seriami w treningu mają się usuwać przesunięciem w prawo z paskiem „Cofnij” (#146, #201). 2026-12-12 właściciel wybrał ćwiczenie w treningu, przesuwane w prawo jak serie.

## Decyzja

- W treningu, który można edytować (aktywnym albo zakończonym w trybie edycji), wiersz serii i cała karta ćwiczenia usuwają się po przesunięciu w prawo o ponad 40% szerokości. Oba klienty.
- Przesunięte ćwiczenie znika od razu, a pasek „Usunięto ćwiczenie” daje „Cofnij” przez 5 s. Usunięcie zapisuje się po końcu okna, gdy zastąpi je kolejne usunięcie, po wyjściu z ekranu albo w bramce zakończenia treningu (to samo odroczone usunięcie co przy seriach: jedno oczekujące usunięcie, seria albo ćwiczenie).
- Wygrywa najgłębsze przesunięcie: przesunięcie serii w rozwiniętej karcie usuwa tylko tę serię. Dotknięcie w polu tekstowym nigdy nie zaczyna przesunięcia (PWA).
- Przycisk kosza na karcie zostaje i nadal pyta o potwierdzenie. Plany, ćwiczenia w planie, zakończone treningi i ćwiczenia w bibliotece zostają przy przyciskach usuwania.

## Rozważana alternatywa

- Przesunięcie w lewo jak w Poczcie iOS: serie już usuwają się w prawo (#146), a jeden kierunek w całej aplikacji łatwiej zapamiętać.
- Przesuwanie planów i zakończonych treningów: kaskadowo usuwają dane na serwerze i potrzebują dłuższego odroczonego zapisu; nie było prośby.

## Konsekwencje

- Ćwiczenie da się usunąć jednym gestem, a pomyłkę cofnąć bez okna dialogowego.
- Naraz czeka tylko jedno usunięcie: drugie przesunięcie zapisuje pierwsze.
- **Zabezpieczenie:** `SwipeDeleteSets.test.tsx` (PWA) oraz `emptyExercises.test.tsx`, `swipeDeleteSets.test.tsx` (apka) obejmują przesunięcie ćwiczenia, regułę najgłębszego przesunięcia i bramkę zakończenia.
