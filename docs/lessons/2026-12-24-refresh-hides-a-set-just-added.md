---
paths: [frontend/src/contexts/data/**, frontend/src/utils/syncManager.ts, frontend/src/utils/auth.ts, frontend/src/utils/localStore.ts, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutActionBar.tsx]
owner: "@mateuszciolkowski"
date: 2026-12-24
---

# A set just added disappears, and the workout buttons stay hidden

## Symptom

A set shows after "Dodaj serię", disappears at once and sometimes comes back (#507). The buttons vanish during a workout until the user leaves it and comes back (#509). PWA on an iPhone, weak signal.

## Root cause

- A refresh compared the counter of local changes when the response headers came, then awaited `response.json()`. The history downloads for seconds on a weak connection, and a set added meanwhile was overwritten by the older answer. The same happened when the refresh started while the set's own POST was on its way: the counter had already moved and the queue was empty.
- `WorkoutItemCard` compares its props itself and left out the ids. After the server numbered a new exercise the buttons kept the temporary id, so the next set was sent but not drawn.
- The bottom bar hides while a field has focus and waited for `focusout`. Safari sends none when the focused field is removed, as the set editor is after a save.

## Fix

- Bodies are read first; the counter is compared last, in the same tick as the write. `authFetch` marks a change of a workout as in flight (`trackWorkoutRequest`), and until it ends `localStore.workoutsChangedSince()` is true; details in [the lesson on the refresh](2026-12-24-pwa-refresh-erased-a-set-still-being-sent.md).
- The comparison includes the item and set ids, and the set actions accept a temporary id that is already mapped.
- The bar also checks `document.activeElement` when elements are added or removed.

The app has none of these: it writes to SQLite and the outbox in one transaction, its ids never change, and its bar follows the keyboard.

## How to detect next time

The tests marked #507 and #509 in `DataContext.test.tsx`, `syncManager.test.ts`, `WorkoutItemCard.test.tsx` and `WorkoutActionBar.test.tsx`. When a server answer replaces local data, no `await` may stand between the check and the write.

---

<!-- PL -->

# Dodana seria znika, a przyciski treningu się nie pokazują

## Objaw

Seria pojawia się po „Dodaj serię”, od razu znika i czasem wraca (#507). Podczas treningu znikają przyciski, dopóki użytkownik nie wyjdzie i nie wejdzie (#509). PWA na iPhonie, słaby zasięg.

## Przyczyna

- Odświeżenie porównywało licznik lokalnych zmian, gdy przyszły nagłówki odpowiedzi, a dopiero potem czekało na `response.json()`. Przy słabym zasięgu historia pobiera się kilka sekund i seria dodana w tym czasie była nadpisywana starszą odpowiedzią. To samo działo się, gdy odświeżenie ruszyło, kiedy POST tej serii był w drodze: licznik już się przesunął, a kolejka była pusta.
- `WorkoutItemCard` sam porównuje swoje propsy i pomijał id. Gdy serwer nadał numer nowemu ćwiczeniu, przyciski trzymały tymczasowe id, więc następna seria była wysyłana, ale nie rysowana.
- Dolny pasek chowa się, gdy pole ma fokus, i czekał na `focusout`. Safari go nie wysyła, gdy pole z fokusem znika, a tak robi edytor serii po zapisie.

## Naprawa

- Najpierw czytana jest treść odpowiedzi; licznik porównywany jest na końcu, w tym samym kroku co zapis. `authFetch` oznacza zmianę treningu jako będącą w drodze (`trackWorkoutRequest`) i do jej końca `localStore.workoutsChangedSince()` jest prawdą; szczegóły w [lekcji o odświeżaniu](2026-12-24-pwa-refresh-erased-a-set-still-being-sent.md).
- Porównanie obejmuje id ćwiczenia i serii, a akcje serii przyjmują tymczasowe id, które ma już mapowanie.
- Pasek sprawdza też `document.activeElement`, gdy elementy są dodawane lub usuwane.

Apka nie ma żadnego z tych błędów: zapisuje do SQLite i outboxa w jednej transakcji, jej id się nie zmieniają, a pasek zależy od klawiatury.

## Jak wykryć następnym razem

Testy oznaczone #507 i #509 w `DataContext.test.tsx`, `syncManager.test.ts`, `WorkoutItemCard.test.tsx` i `WorkoutActionBar.test.tsx`. Gdy odpowiedź serwera zastępuje lokalne dane, między sprawdzeniem a zapisem nie może stać żaden `await`.
