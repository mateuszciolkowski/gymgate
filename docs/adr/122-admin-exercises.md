---
paths: [backend/src/modules/admin/adminExercise.*, frontend/src/features/admin/Exercises.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-28
---

# ADR 122 — The Admin Looks After Every Exercise and Makes a Person's One Shared

Extends ADR 110, point 6: exercises get their own tab in the panel.

## Context

The owner wants to see what people add, correct it, add the start and end photo, and turn a good exercise into a shared one without the author losing anything.

## Decision

1. **Tab "Ćwiczenia"** in the panel lists all exercises with the author and the number of workouts, and opens on those added by people.
2. **Shared ("globalne" in the app) = the same row without an owner** (`creatorUserId` NULL). Workouts, records, notes and plans keep pointing at the same id, and the sync trigger sends the change to every device. The author can no longer edit or delete it. There is no way back in the panel, because others may already use it.
3. **Photos added in the panel are stored in the database** (`exercise_photo_files`) and served under `/uploads/exercise-photos/`, the address of the committed ones, so installed app builds show them. A replaced photo gets a new name, because both clients keep a photo by its address.
4. A change of a person's exercise leaves an entry in the log. The name of the author is not shown to other people.

## Alternatives considered

- A shared copy next to the person's one: the history would stay with the private exercise and the author would see two.
- Files on the server's disk: they disappear with each deploy. An external file store: a new service and key for a few photos.
- Merging a double with an existing shared exercise: not built; the panel only warns about the same name.

## Consequences

- PWA only, like the whole panel. The app gets the results through sync.
- At most about 375 kB per photo in the database and in its backup.
- **Guardrail:** `adminExercise.itest.ts`, `adminPanel.test.tsx`.

---

<!-- PL -->

# ADR 122 — Admin opiekuje się wszystkimi ćwiczeniami i zmienia ćwiczenie osoby na wspólne

Rozszerza punkt 6 ADR 110: ćwiczenia mają w panelu własną zakładkę.

## Kontekst

Właściciel chce widzieć, co dodają ludzie, poprawiać to, dodawać zdjęcie początkowe i końcowe oraz zamieniać dobre ćwiczenie na wspólne tak, żeby autor niczego nie stracił.

## Decyzja

1. **Zakładka „Ćwiczenia”** w panelu pokazuje wszystkie ćwiczenia z autorem i liczbą treningów, a otwiera się na tych dodanych przez ludzi.
2. **Wspólne (w aplikacji „globalne”) = ten sam wiersz bez właściciela** (`creatorUserId` NULL). Treningi, rekordy, notatki i plany dalej wskazują to samo id, a wyzwalacz synchronizacji wysyła zmianę na każde urządzenie. Autor nie może go już edytować ani usunąć. W panelu nie ma powrotu, bo mogą go już używać inni.
3. **Zdjęcia dodane w panelu leżą w bazie** (`exercise_photo_files`) i są podawane pod `/uploads/exercise-photos/`, czyli pod adresem zdjęć z repozytorium, więc pokażą je też zainstalowane wersje apki. Zastąpione zdjęcie dostaje nową nazwę, bo oba klienty zapamiętują zdjęcie po adresie.
4. Zmiana ćwiczenia osoby zostawia wpis w dzienniku. Inni nie widzą imienia autora.

## Rozważane alternatywy

- Wspólna kopia obok ćwiczenia osoby: historia zostałaby przy prywatnym, a autor widziałby dwa.
- Pliki na dysku serwera: znikają przy każdym wdrożeniu. Zewnętrzny magazyn plików: nowa usługa i klucz dla kilku zdjęć.
- Scalanie z istniejącym wspólnym ćwiczeniem: nie powstało; panel tylko ostrzega o tej samej nazwie.

## Konsekwencje

- Tylko PWA, jak cały panel. Apka dostaje wyniki przez synchronizację.
- Najwyżej około 375 kB na zdjęcie w bazie i w jej kopii.
- **Zabezpieczenie:** `adminExercise.itest.ts`, `adminPanel.test.tsx`.
