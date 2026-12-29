---
paths: [backend/prisma/data/builtinExercises.json, backend/scripts/rename-builtin-exercises.ts, frontend/src/utils/exerciseAliases.ts, mobile/src/domain/exerciseAliases.ts, shared/parity/exerciseSearch.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 131 — Built-in Exercises Have Polish Names, and Every Former Name Still Finds Them

Refines ADR 099 (built-in content reaches existing databases by script) and 128 (point 4, the exercises timed by default).

## Context

The owner could not tell some exercises by their names: "Hollow body hold" or "Farmer walk" says little to a person who does not know English gym terms. They also asked for four exercises people often do without equipment, and for the other names to work in the search without being shown.

## Decision

1. **Five built-in exercises get the Polish name people use,** with the English one in brackets where it is well known. The id stays, so plans, workouts and records stay too.

| Before | Now |
|---|---|
| Plank | Deska (plank) |
| Plank boczny | Deska bokiem (side plank) |
| Hollow body hold | Łódka na plecach (hollow hold) |
| Farmer walk | Spacer farmera |
| Dead bug | Martwy robak (dead bug) |

2. **Four new ones:** "Wspinaczka w podporze (mountain climbers)" in repetitions; "Superman", "Krzesełko przy ścianie (wall sit)" and "Zwis na drążku (dead hang)" in time (ADR 128). They are in no built-in plan. No further kinds of plank (owner).
3. **The former, English and common Polish names are hidden search words** in `exerciseAliases.ts` of both clients. They work both ways: a person's own exercise called "Plank boczny" is found by "deska bokiem". A word belongs only to the same exercise, never to a similar one.
4. **An existing database gets the names from `scripts/rename-builtin-exercises.ts`,** run by hand, a dry run unless `--commit`. It changes only the name, by id, and only while the row has the old one, so a name the admin changed stays. It runs before `add-builtin-content.ts`, which looks exercises up by name and stops when one is missing.

## Alternatives considered

- A data migration: it would run by itself on production after a merge (ADR 099).
- Renaming in the clients only: the name would differ between the coach, the export and the screens.
- English names everywhere with Polish search words: the list itself would stay unclear.

## Consequences

- The names change in old workouts as well, because a workout holds the exercise and not its name.
- The new exercises have no photos until the owner approves them.
- An app not yet updated gets the new names with the next sync, but finds the new exercises only by their names.
- **Guardrail:** `tags`, `moreTags`, `tagSearch` and the last `cases` in `shared/parity/exerciseSearch.json`, `renameBuiltinExercises.itest.ts`, `builtinSnapshot.test.ts`, `builtinEquipment.test.ts`.

---

<!-- PL -->

# ADR 131 — Ćwiczenia wbudowane mają polskie nazwy, a każda dawna nazwa dalej je znajduje

Doprecyzowuje ADR 099 (wbudowane treści trafiają do istniejących baz skryptem) i 128 (punkt 4, ćwiczenia domyślnie na czas).

## Kontekst

Właściciel nie potrafił po nazwie poznać niektórych ćwiczeń: „Hollow body hold” albo „Farmer walk” mało mówi komuś, kto nie zna angielskich nazw z siłowni. Poprosił też o cztery ćwiczenia często robione bez sprzętu i o to, żeby inne nazwy działały w wyszukiwarce, ale nie były widoczne.

## Decyzja

1. **Pięć ćwiczeń wbudowanych dostaje polską nazwę, której ludzie używają,** z angielską w nawiasie tam, gdzie jest dobrze znana. Id zostaje, więc plany, treningi i rekordy też.

| Przedtem | Teraz |
|---|---|
| Plank | Deska (plank) |
| Plank boczny | Deska bokiem (side plank) |
| Hollow body hold | Łódka na plecach (hollow hold) |
| Farmer walk | Spacer farmera |
| Dead bug | Martwy robak (dead bug) |

2. **Cztery nowe:** „Wspinaczka w podporze (mountain climbers)” na powtórzenia; „Superman”, „Krzesełko przy ścianie (wall sit)” i „Zwis na drążku (dead hang)” na czas (ADR 128). Nie ma ich w żadnym gotowym planie. Bez kolejnych odmian deski (właściciel).
3. **Dawne, angielskie i potoczne polskie nazwy są niewidocznymi słowami wyszukiwarki** w `exerciseAliases.ts` obu klientów. Działają w obie strony: własne ćwiczenie „Plank boczny” znajduje się po „deska bokiem”. Słowo należy tylko do tego samego ćwiczenia, nigdy do podobnego.
4. **Istniejąca baza dostaje nazwy ze skryptu `scripts/rename-builtin-exercises.ts`,** uruchamianego ręcznie, na próbę, dopóki nie ma `--commit`. Zmienia tylko nazwę, po id i tylko gdy wiersz ma jeszcze starą, więc nazwa zmieniona przez admina zostaje. Uruchamia się go przed `add-builtin-content.ts`, który szuka ćwiczeń po nazwie i zatrzymuje się, gdy którejś brakuje.

## Rozważone alternatywy

- Migracja danych: uruchomiłaby się sama na produkcji po merge'u (ADR 099).
- Zmiana nazw tylko w klientach: nazwa byłaby inna u trenera, w eksporcie i na ekranach.
- Wszędzie angielskie nazwy i polskie słowa w wyszukiwarce: sama lista dalej byłaby niejasna.

## Konsekwencje

- Nazwy zmieniają się też w starych treningach, bo trening trzyma ćwiczenie, a nie jego nazwę.
- Nowe ćwiczenia nie mają zdjęć, dopóki właściciel ich nie zaakceptuje.
- Apka jeszcze bez aktualizacji dostaje nowe nazwy przy najbliższej synchronizacji, ale nowe ćwiczenia znajduje tylko po ich nazwach.
- **Zabezpieczenie:** `tags`, `moreTags`, `tagSearch` i ostatnie `cases` w `shared/parity/exerciseSearch.json`, `renameBuiltinExercises.itest.ts`, `builtinSnapshot.test.ts`, `builtinEquipment.test.ts`.
