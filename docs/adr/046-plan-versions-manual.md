---
paths: [backend/src/modules/plan/plan.history.ts, backend/src/modules/plan/plan.repository.ts, backend/src/modules/plan/plan.service.ts, backend/prisma/migrations/20261219130000_add_plan_versions/migration.sql, shared/parity/planWorkoutVersion.json, frontend/src/features/plans/planVersion.ts, mobile/src/domain/planVersion.ts]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-046 – Plan Versions Are Started by Hand, Each With Its Own History

## Context

Until now every plan edit that changed the name, the short name, the visibility or the ordered exercises wrote a new row to `workout_plan_versions` by itself, and the "Historia" of the plan form listed those rows. The owner wants plans split into versions: "utwórz nową wersję" starts from zero, and every version has its own history of workouts and results. A small fix of a plan should not cut the history in two. Both clients and installed app builds (which cannot be force-updated) must keep working.

## Decision

1. **Manual versions.** The plan has `currentVersion` (starts at 1). Only "Utwórz nową wersję" raises it, by `POST /api/plans/:id/versions` (PWA) or the push operation `plan.newVersion { id }` (app, works offline). Same permission as editing: the author, an admin for a built-in plan. This supersedes the earlier rule that an edit writes a new version row by itself.
2. **A normal edit corrects the current version.** `PUT /api/plans/:id` and `plan.update` rewrite the `workout_plan_versions` row of `currentVersion` (created when missing) and never add a row. Older app builds keep sending `plan.update`; nothing changes for them.
3. **A new version starts clean.** It is a copy of the plan as it is now (the exercises carry over and can be edited afterwards); "clean" means it has no workouts yet. Older versions keep their snapshot and their workouts.
4. **Workouts carry the version.** `workouts.workoutPlanVersion` (nullable). A workout started from a plan stores the plan's `currentVersion` (REST create and `workout.create` take an optional value; when a plan is given without one, the server fills it in). Workouts from before this change are not backfilled: with a null version a workout belongs to the newest version created at or before its `workoutDate`, the oldest version when it is earlier than all of them, and version 1 when the plan has no version rows (`workoutPlanVersionOf`, identical in the server and both clients, fixture `shared/parity/planWorkoutVersion.json`).
5. **Existing history is kept.** The migration sets `currentVersion` of a plan that already has several rows to the newest row, so the old automatic versions (and the built-in series merged in #338) become real versions and the next edit corrects the newest one.
6. **UI (both clients).** "Utwórz nową wersję" in the plan's "⋯" menu and in the editor, with the confirmation "Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii."; the editor then shows "Wersja N". A plan card shows "Wersja N" when N > 1. "Historia" lists the versions newest first, the current one marked "Bieżąca", each with its exercises and the workouts done on it (date, name, number of sets; a tap opens the workout). The history stays online-only for the PWA, and the app shows the last downloaded copy offline as before.
7. **Sync.** The existing `workout_plans` and `workouts` triggers already log the new columns; the pull returns `currentVersion` on plans and `workoutPlanVersion` on workouts; the app's local schema gets both columns (migration 0011).

## Alternative considered

- Keep the automatic versions and only group workouts by them: every small fix would split the history, which the owner does not want.
- Backfill `workouts.workoutPlanVersion` in the migration: a bulk change of the owner's real data for something the derivation rule gives for free.
- A separate table for versions of workouts: one more synced entity; a nullable column is enough.
- Delete the old automatic versions: loses history that exists today.

## Consequences

- A new version takes effect on a device after the next sync; a workout started offline on an older cached plan stores the version that device knew, and the server keeps it.
- Two devices that start a new version of one plan while offline raise it twice; the second push is not stopped (each is an explicit user action).
- History of a plan shows only the caller's own workouts.
- **Guardrail:** `shared/parity/planWorkoutVersion.json` (both parity suites and `plan.history.test.ts`), `backend/src/modules/plan/plan-versions.itest.ts` (REST, push, pull, workout, old-build update), and the UI tests of both clients.

<!-- PL -->

# ADR-046 – Wersje planu zakłada się ręcznie, każda ma własną historię

## Kontekst

Dotąd każda edycja planu, która zmieniła nazwę, skrót, widoczność albo uporządkowane ćwiczenia, sama dopisywała wiersz do `workout_plan_versions`, a „Historia” w formularzu planu wypisywała te wiersze. Właściciel chce podzielić plany na wersje: „utwórz nową wersję” zaczyna od zera, a każda wersja ma własną historię treningów i wyników. Mała poprawka planu nie ma ciąć historii na pół. Oba klienty i zainstalowane wersje apki (których nie da się wymusić do aktualizacji) muszą dalej działać.

## Decyzja

1. **Wersje ręczne.** Plan ma `currentVersion` (od 1). Podnosi ją tylko „Utwórz nową wersję”: `POST /api/plans/:id/versions` (PWA) albo operacja pusha `plan.newVersion { id }` (apka, działa bez sieci). Te same uprawnienia co edycja: autor, a dla planu wbudowanego admin. To zastępuje wcześniejszą zasadę, że edycja sama zapisuje nowy wiersz wersji.
2. **Zwykła edycja poprawia bieżącą wersję.** `PUT /api/plans/:id` i `plan.update` przepisują wiersz `workout_plan_versions` o numerze `currentVersion` (tworzą go, gdy brak) i nigdy nie dodają wiersza. Starsze wersje apki dalej wysyłają `plan.update`; dla nich nic się nie zmienia.
3. **Nowa wersja zaczyna się czysto.** To kopia planu w obecnym stanie (ćwiczenia przechodzą dalej i można je potem edytować); „czysto” znaczy, że nie ma jeszcze treningów. Starsze wersje zachowują migawkę i swoje treningi.
4. **Trening niesie wersję.** `workouts.workoutPlanVersion` (nullable). Trening wystartowany z planu zapisuje `currentVersion` planu (tworzenie przez REST i `workout.create` przyjmują opcjonalną wartość; gdy podano plan bez wersji, uzupełnia ją serwer). Treningów sprzed zmiany nie uzupełniamy wstecz: z pustą wersją trening należy do najnowszej wersji założonej nie później niż jego `workoutDate`, do najstarszej, gdy jest wcześniejszy niż wszystkie, a do wersji 1, gdy plan nie ma wierszy wersji (`workoutPlanVersionOf`, identyczne na serwerze i w obu klientach, fixture `shared/parity/planWorkoutVersion.json`).
5. **Dotychczasowa historia zostaje.** Migracja ustawia `currentVersion` planu, który ma już kilka wierszy, na najnowszy wiersz, więc stare automatyczne wersje (i wbudowane serie scalone w #338) stają się prawdziwymi wersjami, a następna edycja poprawia najnowszą.
6. **Interfejs (oba klienty).** „Utwórz nową wersję” w menu „⋯” planu i w edytorze, z potwierdzeniem „Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.”; edytor pokazuje wtedy „Wersja N”. Karta planu pokazuje „Wersja N”, gdy N > 1. „Historia” wypisuje wersje od najnowszej, bieżąca jest oznaczona „Bieżąca”, każda z ćwiczeniami i treningami zrobionymi na niej (data, nazwa, liczba serii; dotknięcie otwiera trening). Historia w PWA nadal wymaga sieci, a apka bez sieci pokazuje ostatnio pobraną kopię jak dotąd.
7. **Synchronizacja.** Istniejące wyzwalacze `workout_plans` i `workouts` już zapisują nowe kolumny; pull zwraca `currentVersion` w planach i `workoutPlanVersion` w treningach; lokalny schemat apki dostaje obie kolumny (migracja 0011).

## Rozważone alternatywy

- Zostawić automatyczne wersje i tylko grupować treningi po nich: każda drobna poprawka dzieliłaby historię, czego właściciel nie chce.
- Uzupełnić `workouts.workoutPlanVersion` w migracji: masowa zmiana prawdziwych danych właściciela dla czegoś, co daje reguła wyliczania.
- Osobna tabela wersji treningów: kolejna synchronizowana encja; wystarczy kolumna nullable.
- Usunąć stare automatyczne wersje: traci historię, która dziś istnieje.

## Konsekwencje

- Nowa wersja działa na urządzeniu po następnej synchronizacji; trening zaczęty bez sieci na starszym planie z pamięci zapisuje wersję, którą to urządzenie znało, i serwer ją zachowuje.
- Dwa urządzenia, które bez sieci założą nową wersję tego samego planu, podniosą ją dwa razy; drugi push nie jest zatrzymywany (każdy to jawna decyzja użytkownika).
- Historia planu pokazuje tylko własne treningi wołającego.
- **Zabezpieczenie:** `shared/parity/planWorkoutVersion.json` (oba zestawy parytetu i `plan.history.test.ts`), `backend/src/modules/plan/plan-versions.itest.ts` (REST, push, pull, trening, edycja starą wersją) oraz testy interfejsu obu klientów.
