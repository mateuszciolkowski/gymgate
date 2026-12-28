---
paths: [backend/src/modules/admin/exerciseMerge.*, backend/src/modules/exercise/exerciseMerges.ts, frontend/src/features/admin/MergeExercise.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-28
---

# ADR 123 — The Admin Merges a Double Into the Right Exercise

Extends ADR 122, which only warned about a double.

## Context

People add an exercise that already exists under another name. Their history is then split in two, and deleting the double would delete the workouts done with it.

## Decision

1. **"Scal z innym ćwiczeniem"** in the exercises tab: the admin picks the exercise that stays (the most alike names first), reads how many workouts and plans move, and confirms.
2. **Everything moves in one transaction**: workouts with their sets, notes, a person's machine photos, plans with alternatives, and plan history. Statistics are counted again. Then the double is deleted.
3. **When both sides have something**: a plan with both exercises keeps the right one's place, alternatives and superset; two notes become one; the right exercise's name, description and photos stay (it takes the photos of the double only when it has none). A workout with both keeps two entries, because they are different sets.
4. **Only into a global exercise or another one of the same person**: otherwise people would lose sight of an exercise in their own workouts.
5. **The old id keeps leading to the right exercise** (`exercise_merges`). A phone that was offline sends the old id in its workouts and plans; the server follows it in sync push and in the PWA's writes.
6. Times of the moved rows do not change, so a change made offline before the merge does not lose to it.
7. The merge cannot be undone in the panel. It leaves an entry in the log with both ids.

## Alternatives considered

- Hiding the double and showing the other one in its place: every query of both clients would have to know about it.
- Rejecting what a phone sends with the old id: the person would lose a workout done offline.
- Finding and merging doubles automatically: similar names are often different exercises.

## Consequences

- PWA only, like the whole panel. Installed app builds get the result through sync.
- Settings kept only on a device for the double (its unit, repetition range, muted suggestions) are not moved.
- **Guardrail:** `exerciseMerge.itest.ts`, `exerciseMerges.test.ts`, `mergeTargets.test.ts`, `adminPanel.test.tsx`.

---

<!-- PL -->

# ADR 123 — Admin scala duplikat z właściwym ćwiczeniem

Rozszerza ADR 122, w którym panel tylko ostrzegał o duplikacie.

## Kontekst

Ludzie dodają ćwiczenie, które już jest pod inną nazwą. Ich historia dzieli się wtedy na dwie, a usunięcie duplikatu usunęłoby treningi, w których był.

## Decyzja

1. **„Scal z innym ćwiczeniem”** w zakładce ćwiczeń: admin wybiera ćwiczenie, które zostaje (najpierw najbardziej podobne nazwy), czyta, ile treningów i planów przejdzie, i potwierdza.
2. **Wszystko przechodzi w jednej transakcji**: treningi z seriami, notatki, własne zdjęcia maszyn, plany z alternatywami i historia planów. Statystyki liczą się od nowa. Potem duplikat jest usuwany.
3. **Gdy obie strony coś mają**: w planie z oboma ćwiczeniami zostaje miejsce, alternatywy i superseria właściwego; dwie notatki stają się jedną; nazwa, opis i zdjęcia zostają z właściwego (zdjęcia duplikatu bierze tylko wtedy, gdy nie ma żadnych). Trening z oboma zachowuje dwie pozycje, bo to różne serie.
4. **Tylko z ćwiczeniem globalnym albo innym tej samej osoby**: inaczej ludzie nie widzieliby ćwiczenia we własnych treningach.
5. **Stare id dalej prowadzi do właściwego ćwiczenia** (`exercise_merges`). Telefon, który był offline, wysyła stare id w treningach i planach; serwer podąża za nim w wysyłce synchronizacji i w zapisach PWA.
6. Czasy przeniesionych wierszy się nie zmieniają, więc zmiana zrobiona offline przed scaleniem z nim nie przegrywa.
7. Scalenia nie da się cofnąć w panelu. Zostawia wpis w dzienniku z oboma id.

## Rozważane alternatywy

- Ukrycie duplikatu i pokazywanie drugiego w jego miejscu: musiałoby o tym wiedzieć każde zapytanie obu klientów.
- Odrzucanie tego, co telefon wysyła ze starym id: osoba straciłaby trening zrobiony offline.
- Automatyczne szukanie i scalanie duplikatów: podobne nazwy to często różne ćwiczenia.

## Konsekwencje

- Tylko PWA, jak cały panel. Zainstalowane wersje apki dostają wynik przez synchronizację.
- Ustawienia duplikatu trzymane tylko na urządzeniu (jednostka, zakres powtórzeń, wyciszone podpowiedzi) nie przechodzą.
- **Zabezpieczenie:** `exerciseMerge.itest.ts`, `exerciseMerges.test.ts`, `mergeTargets.test.ts`, `adminPanel.test.tsx`.
