---
paths: [backend/prisma/seed.ts, backend/prisma/seed-plans.ts, backend/prisma/seedWorkoutPlans.ts, backend/prisma/seedExercises.ts, backend/prisma/assertLocalDatabase.ts, backend/scripts/add-builtin-content.ts, backend/prisma/data/builtinExercises.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-099 – Built-in Content Reaches the Shared Database by Script; Seeds Are Local Only

## Context

The owner wants six built-in plans (three for men, three for women) and more ab exercises, prepared as a seed, but never seeded into the shared dev + prod database: an earlier seed run there made data disappear. The cause was in `seedWorkoutPlans`, which deleted every built-in plan missing from its file, and a deleted plan cuts its workouts off (`onDelete: SetNull`). Dozens of workouts, also the owner's, still hang on the built-in FBW rows.

## Decision

1. **Seeds run on local databases only.** `assertLocalDatabase` stops `seed` and `seed:plans` when the database host is not local (localhost or a docker service name).
2. **The plan seed only adds.** It never deletes or changes a plan.
3. **One source.** `builtinExercises.json` holds every built-in exercise, `planPrograms` the six plans, for fresh local databases and for the script.
4. **The shared database is changed by hand** with `scripts/add-builtin-content.ts`: a dry run unless `--commit`, one transaction, and a comparison of every row that was there. Only the built-in FBW rows may differ, anything else rolls the whole thing back.
5. **The built-in FBW gets a new version**, not new rows, so the workouts keep their link and the old list stays in the version history. People with at least two finished workouts on it and no active plan first get their own copy, "<plan> (poprzedni)".
6. **The owner's and Wiktoria's own plans** ("FBW Mateusz", "FBW Wiktoria") are own plans and are never touched.

## Alternative considered

- A data migration: it would run by itself on the shared database when merged to `dev`; the owner wants to start it by hand.
- Deleting the old built-in FBW: it would cut its workouts off.

## Consequences

- A new built-in exercise or plan is added to the source files, then with the script. Refreshing the snapshot before the script has run drops the new exercises from the file.
- `make seed` no longer works against the shared database, on purpose.
- **Guardrail:** `assertLocalDatabase.test.ts`, `seedWorkoutPlans.test.ts` (never deletes), `add-builtin-content.test.ts`, and `backup-guard`, which makes a backup before the script.

---

<!-- PL -->

# ADR-099 – Gotowe treści trafiają do wspólnej bazy skryptem; seedy działają tylko lokalnie

## Kontekst

Właściciel chce sześciu gotowych planów (trzy dla mężczyzn, trzy dla kobiet) i więcej ćwiczeń na brzuch, przygotowanych jako seed, ale nigdy nieuruchamianych na wspólnej bazie dev + prod: wcześniejsze uruchomienie seeda sprawiło, że zniknęły dane. Przyczyna była w `seedWorkoutPlans`, który usuwał każdy gotowy plan nieobecny w pliku, a usunięty plan zrywa powiązanie z treningami (`onDelete: SetNull`). Na wierszach gotowego FBW nadal wiszą dziesiątki treningów, także właściciela.

## Decyzja

1. **Seedy działają tylko na lokalnej bazie.** `assertLocalDatabase` zatrzymuje `seed` i `seed:plans`, gdy adres bazy nie jest lokalny (localhost albo nazwa usługi dockera).
2. **Seed planów tylko dodaje.** Nigdy nie usuwa ani nie zmienia planu.
3. **Jedno źródło.** `builtinExercises.json` ma wszystkie gotowe ćwiczenia, a `planPrograms` sześć planów, dla świeżych baz lokalnych i dla skryptu.
4. **Wspólną bazę zmienia się ręcznie** skryptem `scripts/add-builtin-content.ts`: bez `--commit` to tylko próba, wszystko idzie w jednej transakcji i porównywany jest każdy wiersz, który był wcześniej. Różnić się mogą tylko wiersze gotowego FBW, inna różnica cofa całość.
5. **Gotowy FBW dostaje nową wersję**, a nie nowe wiersze, więc treningi zachowują powiązanie, a stara lista zostaje w historii wersji. Osoby z co najmniej dwoma zakończonymi treningami na nim i bez aktywnego planu dostają najpierw własną kopię „<plan> (poprzedni)”.
6. **Własne plany właściciela i Wiktorii** („FBW Mateusz”, „FBW Wiktoria”) są planami użytkowników i nic ich nie rusza.

## Rozważona alternatywa

- Migracja danych: uruchomiłaby się sama na wspólnej bazie po merge'u do `dev`, a właściciel chce uruchomić to ręcznie.
- Usunięcie starego gotowego FBW: zerwałoby powiązanie z treningami.

## Konsekwencje

- Nowe gotowe ćwiczenie lub plan dodaje się do plików źródłowych, a potem skryptem. Odświeżenie zrzutu przed uruchomieniem skryptu usuwa nowe ćwiczenia z pliku.
- `make seed` celowo nie działa już na wspólnej bazie.
- **Zabezpieczenie:** `assertLocalDatabase.test.ts`, `seedWorkoutPlans.test.ts` (niczego nie usuwa), `add-builtin-content.test.ts` oraz `backup-guard`, który robi kopię przed skryptem.
