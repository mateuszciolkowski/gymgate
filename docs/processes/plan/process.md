---
id: plan
diagrams:
  - overview
collection: plan.postman_collection.json
code:
  - backend/src/modules/plan/plan.routes.ts
  - backend/src/modules/plan/plan.schema.ts
  - backend/src/modules/plan/plan.controller.ts
  - backend/src/modules/plan/plan.service.ts
  - backend/src/modules/plan/plan.repository.ts
  - backend/src/modules/plan/plan.history.ts
  - backend/src/modules/sync/sync.schema.ts
  - backend/src/modules/sync/sync.service.ts
  - backend/src/modules/sync/sync.pull.repository.ts
  - frontend/src/contexts/data/usePlanActions.ts
  - frontend/src/contexts/data/useDataStore.ts
  - frontend/src/features/plans/components/PlansScreen.tsx
  - frontend/src/features/plans/components/PlanEditScreen.tsx
  - frontend/src/features/plans/components/PlanCard.tsx
  - frontend/src/features/plans/components/PlanFormScreen.tsx
  - frontend/src/features/plans/components/PlanWorkspace.tsx
  - frontend/src/features/plans/components/PlanVersionsModal.tsx
  - mobile/src/db/repositories/plans.ts
  - mobile/src/features/plans/PlansScreen.tsx
  - mobile/src/features/plans/PlanCard.tsx
  - mobile/src/features/plans/ProgramEditScreen.tsx
  - mobile/src/features/plans/PlanFormScreen.tsx
  - mobile/src/features/plans/PlanVersionsModal.tsx
  - mobile/src/features/plans/planHistoryData.ts
  - mobile/src/domain/planList.ts
  - mobile/src/domain/planDraft.ts
  - mobile/src/domain/planHistory.ts
  - mobile/src/domain/planVersion.ts
  - frontend/src/features/plans/planVersion.ts
---

# Training plans

## How it works, step by step

Picture: [`overview.svg`](diagrams/en/overview.svg) (Polish:
[`pl`](diagrams/pl/overview.svg)). A training plan is an ordered list of exercises with a name.
There are two kinds the user sees: **built-in** plans (prepared by the administrator, nobody owns
them) and **own** plans (the user's). Other users' plans never show, even public ones: community
plans were removed (#403, ADR 055). The user does the same things in the PWA and in the app.

1. **Browsing.** The user sees the plans in two tabs: own („Moje”) and built-in („Gotowe”);
   the screen opens on the first non-empty one. In „Moje” the active plan is first and always
   open, then favourites, then the rest as rows: name, days, version, when last done (ADR 081).
   A tap opens one more plan; „⋯” of an open plan has „Edytuj plan”, the favourite and „Wyłącz jako
   aktywny”, and for a one-day plan also the new version and delete. In „Gotowe” each
   plan is one card, however many variants it has (ADR 117): „Kobieta / Mężczyzna” and „Ile dni w
   tygodniu” are switched inside it („FBW Kobieta”, „FBW Kobieta 2 dni” and „FBW Mężczyzna” are the
   card „FBW”). The person picked on one card holds for all of them. Search and sorting show from 6
   plans in the tab. A plan with days (ADR 065) is one card: its name, „N dni” and its days in order as rows,
   a tap on a day shows its exercises; „Edytuj plan” of an own one opens that screen
   (the name, the days with drag and drop, each day's form, „+ Dodaj dzień”, „Usuń plan”; ADR 068).
   „Zapisz zmiany” at the bottom saves the name; everything else there is saved at once.
   Leaving a changed form asks: „Zapisz i wyjdź” or „Wyjdź bez zapisywania”; the X (in the app „Zostań”) stays.
   The PWA asks the server each time; the app shows the plans it downloaded to the phone with the
   last sync, so it works offline.
2. **Getting an own plan.** Built-in plans are templates (ADR 058): their card's main button is
   „Dodaj do moich planów”, which asks for a name (prefilled with the plan's name, „FBW 2 dni” for „FBW Kobieta 2 dni” (#593), or "<name> (kopia)"
   when the user already has it; 3–100 characters, not one of the user's plan names) and makes a
   private copy (of every day, for a plan with days) with the same exercises, order, alternatives and supersets; the user lands on
   „Moje” with „Utworzono plan „…””. The copy becomes the active plan when none is. Or the user creates a plan from scratch: a name of 3 to 100 characters and 1
   to 50 different exercises in the order they will be done. Each exercise can get up to two
   alternatives („Alternatywy”), to do instead when, say, the machine is taken (#295); the picker lists the exercise's other
   versions (the same movement on other equipment, ADR 029) first, under „Inne wersje”, then other
   exercises for the same main muscles under „Alternatywy” (ADR 030), titled „Alternatywa dla: …”; in a
   workout from the plan the exercise card then offers „Zamień na alternatywę” in its „⋯” menu. Each exercise row has a „⋯” menu with „⇄ Połącz w superserię” (pick any other unpaired exercise; the partner moves right after it) or „Rozłącz superserię”; the pair stands in a frame marked „⇄ SUPERSERIA” with „Rozłącz”, and is dragged as one block (ADR 051). Adding either of them to a workout from the plan adds both (#341, ADR 043). Under the exercises, „Partie
   mięśni” shows the body with the muscle groups the plan loads (#151). „+ Nowy plan” asks for the
   plan's name and opens „Edytuj plan” of the new, still empty plan (ADR 070); days are added only
   there with „+ Dodaj dzień”, whose form edits one day („Nazwa dnia”, listed as "<plan> - <day>"). Two days with one name are refused („Dwa dni mają tę samą nazwę”).
   Leaving a new plan without a day saves nothing. A day can be marked „Dodatkowy”: outside the
   rotation, never „Zalecany dziś”, last on Start.
   Every workout from any plan counts towards the week. The own plans beside the active one stand in the card „Luźny trening” on Start and in „Inne treningi” in „Trenuj”, favourites first, at most three (ADR 130).
   „Dobierz plan do mnie” in „Gotowe” asks seven questions, also about the parts to focus on, and saves the proposed plan fitted to the answers as an own plan (ADR 115); a day of it is created like a plan from scratch.
   The tutorial „Plany” (side menu, „Samouczek”) lights up each of these buttons in turn, for a ready and for an own plan (ADR 111, 116).
   In a computer window (from 1024 px, PWA only, ADR 095) „+ Nowy plan” and „Edytuj plan” open the
   planner instead: all days on one screen with the exercise library beside them. „Zapisz” sends one
   `PUT` per changed day and one `POST` per new day, in that order; a repeated save after an error
   sends only what is left. Rules and errors are the same as in the form.
3. **Changing.** Only the author changes or deletes a plan; built-in plans only an
   administrator. A change can rename the plan, change the exercises and their
   order. There is no „Publiczny plan” switch any more (#403); saving an own plan from the form
   makes it private. An administrator opens a built-in plan whole, from „Plany” in „Narzędzia administratora”;
   a bar says that everybody will see the change, and the way back leads to that list (ADR 132).
4. **Versions and history.** A plan is on one version at a time (ADR 046). A normal change
   corrects the current version. „Utwórz nową wersję” (card „⋯” menu and the editor, after
   „Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.”) starts
   the next one from the plan as it is: the exercises carry over, the workouts do not. The card
   shows „Wersja N” when N > 1. The author opens „Wersje” in the editor (ADR 052): the
   versions with the current one first and marked „Bieżąca”, each with its date range and number
   of workouts; a tap opens the version: results (workouts, sets, last workout), its exercises and
   its workouts (a tap opens the workout). „Historia zmian” is a separate view (from the list or
   from a version, „Co się zmieniło”) with what changed between versions.
   A plan with days has one version (ADR 069): „Wersja N” on its card and on „Edytuj plan”, where
   „Utwórz nową wersję planu” moves every day to N+1, „Wersje planu” shows each day's exercises
   per version with what changed, and a day's „Historia dnia” lists the changes of its exercises
   inside the current version (the server logs them in `workout_plan_versions.edits`).
5. **Favourites.** An own plan can be made a favourite from „⋯”; it moves up the list and can be
   taken out at any time. The API still accepts a built-in one, but the clients no longer offer it
   (ADR 081).
6. **Deleting.** The author deletes the plan; it goes at once and "Cofnij" brings it back for 5 s (ADR 023). Workouts done with it stay; they only lose the
   link to the plan.
7. **Starting a workout.** The active plan has the main button „Rozpocznij <today's day>”
   („Rozpocznij trening” for a one-day plan); any other day, of any own plan, starts with „Zacznij” in its row (a built-in plan has „Dodaj do moich planów” instead, and the new-workout sheet lists
   only own plans; without any own plan the Start screen and the new-workout sheet ask a few questions and propose a built-in plan (the variant for the chosen number of days; the X on Start, „Nie proponuj planu”, hides the proposal for good on this device, ADR 141), and „Wybieram ten plan” copies all its days,
   makes it the active plan and does not start a workout yet, ADR 100): one tap creates a draft workout with the plan, called after the day, or after the plan when it has no days
   (ADR 178; date = now, no gym), puts its exercises in it and opens it. If a workout of this day is already in progress, it is opened. Another one is asked about: back to it, or finish it (one without a set is deleted) and start this day; the main button reads „Wróć do treningu” then (ADR 185).

In the app every change is first saved on the phone and reaches the server with the next sync,
so it also works offline. In the PWA the plan actions need a connection. Starting a workout from
a plan is the [workout process](../workout/process.md); how the sync itself works is the
[sync process](../sync/process.md).

The rest of this section is the technical description.

## Purpose

A plan (`WorkoutPlan`, items `WorkoutPlanItem` with `orderInPlan`) is a template of a workout.
`creatorUserId` decides its kind: `null` = built-in, the user's id = own; `isPublic` is kept in
the contract for installed app builds, but no client shows other users' plans any more (ADR 055). Favourites are rows of `UserFavoritePlan`, versions are rows
of `WorkoutPlanVersion`. This process is every way a plan is listed, created, copied, changed,
starred and deleted, in both clients, and every refusal.

Diagram: `overview` — its source is `diagrams/overview.diagram.toml`. Tests:
[`e2e/plan.postman_collection.json`](e2e/plan.postman_collection.json). Contract:
`backend/src/modules/plan/API.md` and `docs/api/openapi.yaml`.

## Actors

| Lane | Who | How |
|---|---|---|
| User (PWA) | any logged-in user; an admin also manages built-in plans | REST `/api/plans…`, online only (`usePlanActions.ts`) |
| User (app) | the same user in the native app | writes go to the local database and the outbox (`mobile/src/db/repositories/plans.ts`), then `POST /api/sync/push`; plans arrive with `GET /api/sync/pull`; the history is REST `GET /api/plans/{id}/history` |

The backend has no step of its own here: the version and the sync log rows are written inside
the same request (see "Side effects").

## Triggers

- PWA: the plans screen loads `GET /api/plans?tab=mine`, `tab=builtin` and `tab=community`
  (the last only so a past workout on another user's plan still finds its plan; the screen shows none of them);
  the form sends `POST /api/plans` or `PUT /api/plans/{id}`; the list sends
  `POST /api/plans/{id}/duplicate`, `POST`/`DELETE /api/plans/{id}/favorite` and
  `DELETE /api/plans/{id}`; the form's history button sends `GET /api/plans/{id}/history`;
  „Utwórz nową wersję” sends `POST /api/plans/{id}/versions`.
- App: push operations `plan.create`, `plan.update`, `plan.newVersion`, `plan.delete`,
  `plan.duplicate`, `plan.favorite`, `plan.unfavorite`; the plans come with the pull (all visible plans with
  `isFavorite`, then the changed ones and `deletes` of `entity` `plan`).

## Rules

### Who sees and who changes what

| Plan | Sees it (list, details, copy, star) | Changes, deletes, sees history |
|---|---|---|
| built-in (`creatorUserId` = `null`) | everyone | only an admin |
| own, private | only the author | only the author |
| own, public | everyone through the API; no client lists it any more (ADR 055) | only the author |

A plan the user cannot see answers 404 `Nie znaleziono planu` to `GET`, duplicate and favourite. A plan
the user sees but cannot change answers 403: `Możesz edytować tylko własne plany` (`PUT`),
`Możesz usuwać tylko własne plany` (`DELETE`), `Możesz przeglądać historię tylko własnych planów`
(history). `PUT` and `DELETE` of another user's private plan answer 403 as well (they do not hide
the plan). A missing plan answers 404 `Nie znaleziono planu`; an id that is not a UUID answers 400
`Nieprawidłowe dane`.

### Create and change (PWA)

| HTTP | Error | When |
|---|---|---|
| 400 | `Nieprawidłowe dane` | name shorter than 3 (`Nazwa musi mieć co najmniej 3 znaki`) or longer than 100, no exercises (`Dodaj co najmniej jedno ćwiczenie`), more than 50, a repeated exercise (`Ćwiczenia w planie nie mogą się powtarzać`), short name over 50 |
| 400 | `Nie znaleziono ćwiczeń: <id>, …` | an exercise or an alternative does not exist |
| 400 | `Nieprawidłowe dane` / `Superseria łączy dokładnie dwa ćwiczenia` | a superset group with one or more than two exercises, or for an exercise outside the plan (`Superseria dotyczy ćwiczenia spoza planu`) |
| 400 | `Nieprawidłowe dane` / `Ćwiczenie nie może być swoją alternatywą` | more than 2 alternatives for an exercise, a repeated alternative, an exercise as its own alternative, or an alternative for an exercise outside the plan (`Alternatywa dotyczy ćwiczenia spoza planu`) |
| 400 | `Nie można udostępnić planu: zawiera prywatne ćwiczenia (<name>, …)` | the plan is or becomes public and holds an exercise that is not global (global = `creatorUserId` `null` or `"1"`) |
| 403 | `Brak uprawnień do tworzenia globalnych planów treningowych` | `isGlobal` = `true` on create by a user who is not an admin |
| 403 | `Możesz tworzyć wersje tylko własnych planów` | `POST /api/plans/{id}/versions` by someone who cannot edit the plan |
| 409 | `Plan o tej nazwie już istnieje` | the author already has a plan with that name (exact match); for a built-in plan: `Plan globalny o tej nazwie już istnieje` |
| 409 | `Plan został w tym samym czasie zmieniony gdzie indziej, spróbuj ponownie` | two requests of one plan raced for the same version number |

- `PUT` with `exerciseIds` replaces all items in the given order; without it the items stay.
- `alternatives` (`exerciseId` → up to 2 other ids) is optional on create and change. A `PUT`
  without it keeps the alternatives of the exercises that stay, so older app builds never wipe
  them. A public plan needs global alternatives as well.
- `supersetGroups` (`exerciseId` → group id, each id on exactly two exercises) is optional on
  create and change (#341). A `PUT` without it keeps the groups of the exercises that stay; `{}`
  unlinks all. The plan editor keeps a pair only while its two exercises are neighbours.
- `isGlobal` (admin): `true` makes the plan built-in and public. Whenever `isGlobal` is sent on
  `PUT`, the plan is forced public — see the open questions below.
- `audience` (`MALE` / `FEMALE` / `UNISEX`, ADR 060) is optional on create and change, for any plan
  the caller may edit. Omitted, the stored value stays (older app builds never send it). Both forms
  show "Dla kogo" chips (Dla każdego by default) for every plan; a copy keeps the source's audience.
- `programId`, `programName`, `dayName`, `dayOrder` (ADR 065) are optional on create and change;
  omitted keeps the stored value, `null` clears it. Rows sharing `programId` are the days of one
  plan; each is named "<programName> - <dayName>" by the clients. `dayOptional` (ADR 070) marks an
  extra day: outside the rotation, never „Zalecany dziś”.
- `outsideGoal` (ADR 125; since ADR 130 no client sends it and it changes nothing) is optional on create, change and copy. The server
  writes a change to every day of the plan, and a day joining a plan takes the plan's value. It affects only workouts
  started later. Omitted: false on create, unchanged on change, the source's value on a copy.
- A save asks first when the day's content changed since the edit started (ADR 182): „Którą wersję zostawić?”, with „Weź
  nową” or „Zapisz moją”. The PWA sends `expectedUpdatedAt` and the server answers 409 `Plan zmienił się w
  trakcie edycji`; the app compares with the plan on the phone and asks for a sync when the form opens. Another place
  among the days or a new version does not count.

### New version

- `POST /api/plans/{id}/versions` → 201 with the plan (`currentVersion` + 1). Same permission as
  `PUT`. It writes the snapshot of the plan as it is now as the new version (and, for a plan that
  never saved a row for its present version, that row first). Older versions and their workouts do
  not change. No body.
- `PUT` never creates a version; it corrects the row of the current one (also when it comes from an
  older app build as `plan.update`).

### Copy

- `POST /api/plans/{id}/duplicate` needs only a visible source. An optional body `{ name }` (#402,
  3–100 characters, trimmed) names the copy; a name the user already has is 409. Without it the
  copy is private, owned by the
  user, without a short name, with the source's exercises in order, named `<name> (kopia)`,
  `<name> (kopia 2)` … up to 999 (then 409
  `Nie można utworzyć unikalnej nazwy kopii planu — zmień nazwę ręcznie`).
- The app computes the copy name on the phone and sends it as `name`; the server does not rename
  it, a taken name is rejected `conflict`.
- A plan with days (ADR 065) is copied day by day with the same new `programId` and `programName`
  in the body (`plan.duplicate` carries them too); each copy keeps its `dayName` and `dayOrder`.

### Favourites

- `POST /api/plans/{id}/favorite` → 200, idempotent; `DELETE` → 204, idempotent. Both need a
  visible plan (else 404). The star is per user and shows as `isFavorite` on every plan returned.

### Delete

- `DELETE /api/plans/{id}` → 204. Items and favourites go with the plan; workouts keep existing
  with `workoutPlanId` set to `null`.

### The app's operations (`POST /api/sync/push`)

Every operation answers a result of its own; one rejection does not stop the rest. The handlers
call the same service as the PWA, so the messages above are the `error` of a `rejected` result,
with `code` `validation`, `bad_request`, `forbidden`, `not_found` or `conflict`.

| Operation | Behaviour beyond the PWA rules |
|---|---|
| `plan.create` | the plan gets the phone's `id`; an existing own id answers `applied` again |
| `plan.update` | `superseded` (with `current`) when `at` is older than the plan's `updatedAt`; a missing plan is `not_found` |
| `plan.newVersion` | `id` of the plan; a missing plan is `not_found`, a plan the user cannot edit `forbidden`; never `superseded` (the plan's `updatedAt` does not move back); a repeated `opId` is `duplicate` |
| `plan.delete` | a missing plan is `applied` (nothing to delete) |
| `plan.duplicate` | `id` of the copy, `sourceId`, `name` from the phone |
| `plan.favorite` | an invisible or missing plan is `not_found` |
| `plan.unfavorite` | a missing plan is `applied` |

The app checks the same rules before saving locally (name, exercises, author, public
exercises, name taken among the plans it knows), so a rejection is rare; when one comes, the
pull brings the server's state back.

## Side effects

- **Versions.** Create (and copy) writes version 1 and `currentVersion` = 1. A change rewrites the
  row of the current version; only „new version” adds a row and raises `currentVersion`. Each
  version keeps the exercise names of its snapshot. `GET /api/plans/{id}/history` returns the
  versions newest first with `isCurrent` and the user's completed workouts of each: a workout
  belongs to its `workoutPlanVersion`, or, when that is empty (done before versions), to the
  version current at its `workoutDate` (the same function in both clients, `planWorkoutVersion`
  fixture). A plan whose current version has no row yet shows its present state there.
- **Workouts.** A workout started from a plan stores the plan's `currentVersion` as
  `workoutPlanVersion` (the server fills it in when the client sends none).
- **Sync log.** Database triggers write `sync_changes` for every change of `workout_plans`,
  `workout_plan_items` and `user_favorite_plans`: to the author, and to everyone when the plan is
  built-in or public (before and after the change, so a plan made private disappears from the
  others' phones). A favourite is logged only to its user. The pull answers a plan that is no
  longer visible as a delete.

## What the e2e tests do not cover, and why

- **Admin steps** (`isGlobal`, changing or deleting a built-in plan as admin, its history): no
  route makes a user an admin and the e2e tests add no test-only route (ADR 010). Covered by
  `plan.service.test.ts`.
- **Offline work in the app** and the PWA's offline message: a property of the clients, not of
  the API; the app's outbox is in the [sync process](../sync/process.md).
- **The race** `Plan został w tym samym czasie zmieniony gdzie indziej, spróbuj ponownie` and the 999-copies
  limit: cannot be reached reliably through the API.
- **Plans with days** (`programId`, `programName`, `dayName`, `dayOrder`, ADR 065): not in the
  collection yet; covered by `plan.service.test.ts`, `plan.controller.test.ts` and the clients' tests.

## Open questions and findings

- The PWA reads `err.message` from an error answer, but the API sends `error`: the user sees only
  "Nie udało się utworzyć planu" / "Nie udało się zapisać planu" / "Nie udało się skopiować planu", never the reason
  (taken name, private exercise). The app shows its own local message.
- The PWA form sends `isGlobal` on every save by an admin, and the server forces a plan public
  whenever `isGlobal` is sent on `PUT`: an admin who edits a private own plan in the PWA makes it
  public. The app sends `isGlobal` only when it changed. Not decided which behaviour is wanted.
- `backend/src/modules/plan/API.md` and `docs/modules/plan.md` name the copy `(copy)`; the code
  names it `(kopia)`.

<!-- PL -->

# Plany treningowe

## Jak to działa, krok po kroku

Obraz: [`overview.svg`](diagrams/en/overview.svg) (po polsku:
[`pl`](diagrams/pl/overview.svg)). Plan treningowy to uporządkowana lista ćwiczeń z nazwą. Są
dwa rodzaje widoczne dla użytkownika: plany **wbudowane** (przygotowane przez administratora, nikt
ich nie posiada) i plany **własne** (użytkownika). Cudze plany nigdy się nie pokazują, nawet
publiczne: plany społeczności usunięto (#403, ADR 055). Użytkownik robi to samo w PWA i w aplikacji.

1. **Przeglądanie.** Użytkownik widzi plany w dwóch zakładkach: własne („Moje”) i wbudowane
   („Gotowe”); ekran otwiera się na pierwszej niepustej. W „Moje” aktywny plan jest pierwszy i zawsze
   otwarty, potem ulubione, potem reszta jako wiersze: nazwa, dni, wersja, kiedy ostatnio (ADR 081).
   Stuknięcie otwiera jeszcze jeden plan; „⋯” otwartego planu ma „Edytuj plan”, ulubione i „Wyłącz
   jako aktywny”, a w planie jednodniowym także nową wersję i usuwanie. W „Gotowe” każdy
   plan to jedna karta, bez względu na liczbę wariantów (ADR 117): „Kobieta / Mężczyzna” i „Ile dni w
   tygodniu” przełącza się w środku („FBW Kobieta”, „FBW Kobieta 2 dni” i „FBW Mężczyzna” to karta
   „FBW”). Osoba wybrana na jednej karcie obowiązuje na wszystkich. Szukanie i sortowanie są od 6
   planów w zakładce. Plan z dniami (ADR 065) to jedna karta: nazwa, „N dni” i dni po kolei jako wiersze,
   stuknięcie w dzień pokazuje jego ćwiczenia; „Edytuj plan” własnego otwiera ten ekran
   (nazwa, dni z przeciąganiem, formularz każdego dnia, „+ Dodaj dzień”, „Usuń plan”; ADR 068).
   „Zapisz zmiany” na dole zapisuje nazwę; reszta zapisuje się od razu.
   Wyjście ze zmienionego formularza pyta: „Zapisz i wyjdź” albo „Wyjdź bez zapisywania”; X (w aplikacji „Zostań”) zostawia na formularzu.
   PWA pyta serwer za każdym razem; aplikacja pokazuje plany pobrane na telefon
   przy ostatniej synchronizacji, więc działa bez sieci.
2. **Własny plan.** Plany wbudowane to szablony (ADR 058): główny przycisk ich karty to
   „Dodaj do moich planów”, który pyta o nazwę (wpisana nazwa planu, przy „FBW Kobieta 2 dni” samo „FBW 2 dni” (#593), albo „<nazwa> (kopia)”, gdy
   użytkownik już ją ma; 3–100 znaków, nie nazwa innego planu użytkownika) i robi prywatną kopię
   (wszystkich dni, gdy to plan z dniami)
   z tymi samymi ćwiczeniami, kolejnością, alternatywami i superseriami; użytkownik ląduje w „Moje”
   z „Utworzono plan „…””. Kopia staje się aktywnym planem, gdy żadnego nie ma. Albo użytkownik tworzy plan od zera: nazwa od 3 do 100 znaków i od 1 do 50 różnych ćwiczeń
   w kolejności wykonywania. Każde ćwiczenie może dostać do dwóch alternatyw („Alternatywy”),
   do zrobienia zamiast niego, np. gdy maszyna jest zajęta (#295); wybór pokazuje najpierw inne
   wersje ćwiczenia (ten sam ruch na innym sprzęcie, ADR 029) pod „Inne wersje”, potem inne ćwiczenia
   na te same mięśnie główne pod „Alternatywy” (ADR 030), z tytułem „Alternatywa dla: …”; w treningu z planu karta
   ćwiczenia ma wtedy w menu „⋯” „Zamień na alternatywę”. Każdy wiersz ćwiczenia ma menu „⋯” z „⇄ Połącz w superserię” (wybierasz dowolne inne ćwiczenie bez pary, partner trafia tuż pod nie) albo „Rozłącz superserię”; para stoi w ramce „⇄ SUPERSERIA” z „Rozłącz” i przeciąga się ją jako jeden blok (ADR 051). Dodanie któregokolwiek z nich do treningu z planu dodaje oba (#341, ADR 043). Pod ćwiczeniami
   przycisk „Partie mięśni” pokazuje sylwetkę z partiami, które plan obciąża (#151). „+ Nowy plan”
   pyta o nazwę planu i otwiera „Edytuj plan” nowego, jeszcze pustego planu (ADR 070); dni dodaje się
   tylko tam przez „+ Dodaj dzień”, którego formularz edytuje jeden dzień („Nazwa dnia”, widnieje jako
   „<plan> - <dzień>”). Dwóch dni o jednej nazwie nie da się zapisać („Dwa dni mają tę samą nazwę”). Wyjście z nowego planu bez dnia niczego nie zapisuje. Dzień można oznaczyć
   jako „Dodatkowy”: poza kolejką, nigdy „Zalecany dziś”, na Starcie na końcu.
   Każdy trening z każdego planu liczy się do tygodnia. Własne plany inne niż aktywny stoją w karcie „Luźny trening” na Starcie i w „Inne treningi” w „Trenuj”, najpierw ulubione, najwyżej trzy (ADR 130).
   „Dobierz plan do mnie” w „Gotowe” zadaje siedem pytań, także o partie, na których komuś zależy, i zapisuje proponowany plan dopasowany do odpowiedzi jako własny (ADR 115); jego dzień powstaje tak jak plan od zera.
   Samouczek „Plany” (menu z lewej, „Samouczek”) podświetla po kolei każdy z tych przycisków, przy planie gotowym i własnym (ADR 111, 116).
   W oknie na komputerze (od 1024 px, tylko PWA, ADR 095) „+ Nowy plan” i „Edytuj plan” otwierają
   planer: wszystkie dni na jednym ekranie, a obok biblioteka ćwiczeń. „Zapisz” wysyła po jednym
   `PUT` na zmieniony dzień i po jednym `POST` na nowy dzień, w tej kolejności; ponowny zapis po
   błędzie wysyła tylko to, co zostało. Reguły i błędy są takie same jak w formularzu.
3. **Zmiana.** Plan zmienia albo usuwa tylko autor; plany wbudowane tylko administrator. Zmiana
   może dotyczyć nazwy, ćwiczeń i ich kolejności. Przełącznika „Publiczny plan” już nie ma
   (#403); zapis własnego planu z formularza robi go prywatnym. Administrator otwiera plan wbudowany
   w całości, z „Planów” w „Narzędziach administratora”; pasek mówi, że zmianę zobaczą wszyscy, a powrót prowadzi
   do tej listy (ADR 132).
4. **Wersje i historia.** Plan jest naraz na jednej wersji (ADR 046). Zwykła zmiana poprawia
   bieżącą wersję. „Utwórz nową wersję” (menu „⋯” karty i edytor, po pytaniu „Nowa wersja
   zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.”) zakłada kolejną z
   planu w obecnym stanie: ćwiczenia przechodzą dalej, treningi nie. Karta pokazuje „Wersja N”,
   gdy N > 1. Autor otwiera w edytorze „Wersje” (ADR 052): wersje z bieżącą na górze i
   z napisem „Bieżąca”, każda z zakresem dat i liczbą treningów; dotknięcie otwiera wersję: wyniki
   (treningi, serie, ostatni trening), jej ćwiczenia i treningi (dotknięcie otwiera trening).
   „Historia zmian” to osobny widok (z listy albo z wersji, „Co się zmieniło”) z tym, co zmieniło
   się między wersjami.
   Plan z dniami ma jedną wersję (ADR 069): „Wersja N” na karcie i na „Edytuj plan”, gdzie
   „Utwórz nową wersję planu” przenosi każdy dzień na N+1, „Wersje planu” pokazuje ćwiczenia każdego
   dnia w każdej wersji ze zmianami, a „Historia dnia” wylicza zmiany jego ćwiczeń
   w obrębie bieżącej wersji (serwer zapisuje je w `workout_plan_versions.edits`).
5. **Ulubione.** Własny plan można dodać do ulubionych w „⋯”; przesuwa się wtedy w górę listy i w
   każdej chwili można go z nich usunąć. API nadal przyjmuje plan wbudowany, ale klienty już tego nie
   proponują (ADR 081).
6. **Usunięcie.** Autor usuwa plan; znika od razu, a „Cofnij” przywraca go przez 5 s (ADR 023). Treningi zrobione z nim zostają; tracą tylko powiązanie z
   planem.
7. **Rozpoczęcie treningu.** Aktywny plan ma główny przycisk „Rozpocznij <dzisiejszy dzień>”
   („Rozpocznij trening” w planie jednodniowym); każdy inny dzień, dowolnego własnego planu, zaczyna „Zacznij” w jego wierszu (wbudowany ma zamiast niego „Dodaj do moich planów”, a arkusz nowego treningu
   pokazuje tylko własne plany; bez żadnego własnego planu ekran Start i arkusz nowego treningu zadają kilka pytań i proponują plan wbudowany (wariant na wybraną liczbę dni; X na Starcie, „Nie proponuj planu”, chowa propozycję na stałe na tym urządzeniu, ADR 141), a „Wybieram ten plan” kopiuje
   wszystkie jego dni, ustawia go jako aktywny i nie zaczyna jeszcze treningu, ADR 100): jedno dotknięcie tworzy szkic treningu z planem, nazwany jak dzień, a w planie bez dni
   jak plan (ADR 178; data = teraz, bez siłowni), wstawia do niego ćwiczenia i od razu go otwiera. Gdy trwa już trening tego dnia,
   otwiera się on. Przy innym trwającym treningu pojawia się pytanie: wrócić do niego czy zakończyć go (bez serii znika) i zacząć ten dzień; główny przycisk to wtedy „Wróć do treningu” (ADR 185).

W aplikacji każda zmiana zapisuje się najpierw na telefonie i trafia na serwer przy następnej
synchronizacji, więc działa też bez sieci. W PWA akcje planów wymagają połączenia. Rozpoczęcie
treningu z planu to [proces treningu](../workout/process.md); działanie samej synchronizacji to
[proces synchronizacji](../sync/process.md).

Reszta tej sekcji to opis techniczny.

## Cel

Plan (`WorkoutPlan`, pozycje `WorkoutPlanItem` z `orderInPlan`) to szablon treningu.
`creatorUserId` decyduje o rodzaju: `null` = wbudowany, id użytkownika = własny; `isPublic`
zostaje w kontrakcie dla zainstalowanych wersji aplikacji, ale żaden klient nie pokazuje już cudzych planów (ADR 055). Ulubione to wiersze `UserFavoritePlan`,
wersje to wiersze `WorkoutPlanVersion`. Ten proces to każdy sposób, w jaki plan jest listowany,
tworzony, kopiowany, zmieniany, oznaczany gwiazdką i usuwany, w obu klientach, oraz każda odmowa.

Diagram: `overview` — jego źródło to `diagrams/overview.diagram.toml`. Testy:
[`e2e/plan.postman_collection.json`](e2e/plan.postman_collection.json). Kontrakt:
`backend/src/modules/plan/API.md` i `docs/api/openapi.yaml`.

## Aktorzy

| Tor | Kto | Jak |
|---|---|---|
| Użytkownik (PWA) | każdy zalogowany użytkownik; admin zarządza też planami wbudowanymi | REST `/api/plans…`, tylko online (`usePlanActions.ts`) |
| Użytkownik (aplikacja) | ten sam użytkownik w aplikacji natywnej | zapisy idą do lokalnej bazy i kolejki wysyłki (`mobile/src/db/repositories/plans.ts`), potem `POST /api/sync/push`; plany przychodzą z `GET /api/sync/pull`; historia to REST `GET /api/plans/{id}/history` |

Backend nie ma tu własnego kroku: wersja i wiersze logu synchronizacji zapisują się w tym samym
żądaniu (zobacz „Skutki uboczne”).

## Wyzwalacze

- PWA: ekran planów ładuje `GET /api/plans?tab=mine`, `tab=builtin` i `tab=community`
  (ostatnie tylko po to, by dawny trening na cudzym planie dalej znajdował swój plan; ekran żadnego z nich nie pokazuje);
  formularz wysyła `POST /api/plans` albo `PUT /api/plans/{id}`; lista wysyła
  `POST /api/plans/{id}/duplicate`, `POST`/`DELETE /api/plans/{id}/favorite` oraz
  `DELETE /api/plans/{id}`; przycisk historii w formularzu wysyła `GET /api/plans/{id}/history`;
  „Utwórz nową wersję” wysyła `POST /api/plans/{id}/versions`.
- Aplikacja: operacje pusha `plan.create`, `plan.update`, `plan.newVersion`, `plan.delete`,
  `plan.duplicate`, `plan.favorite`, `plan.unfavorite`; plany przychodzą z pullem (wszystkie widoczne plany z
  `isFavorite`, potem zmienione i `deletes` z `entity` `plan`).

## Reguły

### Kto co widzi i kto co zmienia

| Plan | Widzi go (lista, szczegóły, kopia, gwiazdka) | Zmienia, usuwa, widzi historię |
|---|---|---|
| wbudowany (`creatorUserId` = `null`) | wszyscy | tylko admin |
| własny, prywatny | tylko autor | tylko autor |
| własny, publiczny | wszyscy przez API; żaden klient już go nie listuje (ADR 055) | tylko autor |

Plan, którego użytkownik nie widzi, odpowiada 404 `Nie znaleziono planu` na `GET`, kopię i gwiazdkę.
Plan, który użytkownik widzi, ale nie może zmienić, odpowiada 403: `Możesz edytować tylko własne plany`
(`PUT`), `Możesz usuwać tylko własne plany` (`DELETE`),
`Możesz przeglądać historię tylko własnych planów` (historia). `PUT` i `DELETE` cudzego prywatnego
planu też odpowiadają 403 (nie ukrywają planu). Brakujący plan odpowiada 404 `Nie znaleziono planu`;
id, które nie jest UUID, odpowiada 400 `Nieprawidłowe dane`.

### Tworzenie i zmiana (PWA)

| HTTP | Błąd | Kiedy |
|---|---|---|
| 400 | `Nieprawidłowe dane` | nazwa krótsza niż 3 (`Nazwa musi mieć co najmniej 3 znaki`) albo dłuższa niż 100, brak ćwiczeń (`Dodaj co najmniej jedno ćwiczenie`), więcej niż 50, powtórzone ćwiczenie (`Ćwiczenia w planie nie mogą się powtarzać`), skrót ponad 50 |
| 400 | `Nie znaleziono ćwiczeń: <id>, …` | ćwiczenie albo alternatywa nie istnieje |
| 400 | `Nieprawidłowe dane` / `Superseria łączy dokładnie dwa ćwiczenia` | grupa superserii z jednym albo więcej niż dwoma ćwiczeniami albo dla ćwiczenia spoza planu (`Superseria dotyczy ćwiczenia spoza planu`) |
| 400 | `Nieprawidłowe dane` / `Ćwiczenie nie może być swoją alternatywą` | więcej niż 2 alternatywy ćwiczenia, powtórzona alternatywa, ćwiczenie jako własna alternatywa albo alternatywa ćwiczenia spoza planu (`Alternatywa dotyczy ćwiczenia spoza planu`) |
| 400 | `Nie można udostępnić planu: zawiera prywatne ćwiczenia (<name>, …)` | plan jest albo staje się publiczny i zawiera ćwiczenie, które nie jest globalne (globalne = `creatorUserId` `null` albo `"1"`) |
| 403 | `Brak uprawnień do tworzenia globalnych planów treningowych` | `isGlobal` = `true` przy tworzeniu przez użytkownika, który nie jest adminem |
| 403 | `Możesz tworzyć wersje tylko własnych planów` | `POST /api/plans/{id}/versions` przez kogoś, kto nie może edytować planu |
| 409 | `Plan o tej nazwie już istnieje` | autor ma już plan o tej nazwie (dokładnie tej); dla planu wbudowanego: `Plan globalny o tej nazwie już istnieje` |
| 409 | `Plan został w tym samym czasie zmieniony gdzie indziej, spróbuj ponownie` | dwa żądania jednego planu ścigały się o ten sam numer wersji |

- `PUT` z `exerciseIds` zastępuje wszystkie pozycje w podanej kolejności; bez niego pozycje
  zostają.
- `alternatives` (`exerciseId` → do 2 innych id) jest opcjonalne przy tworzeniu i zmianie. `PUT`
  bez niego zostawia alternatywy ćwiczeń, które zostają w planie, więc starsze wersje aplikacji
  ich nie kasują. Plan publiczny wymaga też globalnych alternatyw.
- `supersetGroups` (`exerciseId` → id grupy, każde id na dokładnie dwóch ćwiczeniach) jest
  opcjonalne przy tworzeniu i zmianie (#341). `PUT` bez niego zostawia grupy ćwiczeń, które
  zostają; `{}` rozłącza wszystkie. Edytor planu trzyma parę tylko, dopóki jej dwa ćwiczenia sąsiadują.
- `isGlobal` (admin): `true` robi z planu plan wbudowany i publiczny. Za każdym razem, gdy
  `isGlobal` jest wysłane w `PUT`, plan staje się publiczny — zobacz otwarte pytania niżej.
- `audience` (`MALE` / `FEMALE` / `UNISEX`, ADR 060) jest opcjonalne przy tworzeniu i zmianie, dla
  każdego planu, który wołający może edytować. Pominięte zostawia zapisaną wartość (starsze wersje
  aplikacji go nie wysyłają). Oba formularze pokazują chipy „Dla kogo” (domyślnie Dla każdego) przy
  każdym planie; kopia zachowuje odbiorcę źródła.
- `programId`, `programName`, `dayName`, `dayOrder` (ADR 065) są opcjonalne przy tworzeniu i
  zmianie; pominięte zostawia zapisaną wartość, `null` ją czyści. Wiersze z tym samym `programId` to
  dni jednego planu; klienty nazywają każdy „<programName> - <dayName>”. `dayOptional` (ADR 070)
  oznacza dzień dodatkowy: poza kolejką, nigdy „Zalecany dziś”.
- `outsideGoal` (ADR 125; od ADR 130 żaden klient go nie wysyła i nic nie zmienia) jest opcjonalne przy tworzeniu, zmianie i kopii. Serwer
  zapisuje zmianę w każdym dniu planu, a dzień dołączany do planu przejmuje jego wartość. Dotyczy tylko treningów
  zaczętych później. Pominięte: false przy tworzeniu, bez zmian przy zmianie, wartość źródła przy kopii.
- Zapis najpierw pyta, gdy treść dnia zmieniła się od początku edycji (ADR 182): „Którą wersję zostawić?”, z wyborem „Weź
  nową” albo „Zapisz moją”. PWA wysyła `expectedUpdatedAt`, a serwer odpowiada 409 `Plan zmienił się w trakcie
  edycji`; apka porównuje z planem w telefonie i prosi o synchronizację przy otwarciu formularza. Inne miejsce wśród
  dni i nowa wersja się nie liczą.

### Nowa wersja

- `POST /api/plans/{id}/versions` → 201 z planem (`currentVersion` + 1). Te same uprawnienia co
  `PUT`. Zapisuje migawkę planu w obecnym stanie jako nową wersję (a dla planu, który nie miał
  wiersza swojej obecnej wersji, najpierw ten wiersz). Starsze wersje i ich treningi się nie
  zmieniają. Bez treści żądania.
- `PUT` nigdy nie tworzy wersji; poprawia wiersz bieżącej (także gdy przychodzi ze starszej
  wersji apki jako `plan.update`).

### Kopia

- `POST /api/plans/{id}/duplicate` wymaga tylko widocznego źródła. Opcjonalne ciało `{ name }`
  (#402, 3–100 znaków, przycinane) nadaje kopii nazwę; nazwa, którą użytkownik już ma, to 409.
  Bez niego kopia jest prywatna, należy do
  użytkownika, bez skrótu, z ćwiczeniami źródła w kolejności, z nazwą `<name> (kopia)`,
  `<name> (kopia 2)` … do 999 (potem 409
  `Nie można utworzyć unikalnej nazwy kopii planu — zmień nazwę ręcznie`).
- Aplikacja liczy nazwę kopii na telefonie i wysyła ją jako `name`; serwer jej nie zmienia, zajęta
  nazwa jest odrzucana z `conflict`.
- Plan z dniami (ADR 065) kopiuje się dzień po dniu z tym samym nowym `programId` i `programName`
  w ciele (`plan.duplicate` też je niesie); każda kopia zachowuje swoje `dayName` i `dayOrder`.

### Ulubione

- `POST /api/plans/{id}/favorite` → 200, idempotentne; `DELETE` → 204, idempotentne. Oba wymagają
  widocznego planu (inaczej 404). Gwiazdka jest per użytkownik i widać ją jako `isFavorite` na
  każdym zwróconym planie.

### Usunięcie

- `DELETE /api/plans/{id}` → 204. Pozycje i gwiazdki znikają z planem; treningi zostają z
  `workoutPlanId` ustawionym na `null`.

### Operacje aplikacji (`POST /api/sync/push`)

Każda operacja ma własny wynik; jedna odmowa nie zatrzymuje reszty. Handlery wołają ten sam
serwis co PWA, więc powyższe komunikaty to `error` wyniku `rejected`, z `code` `validation`,
`bad_request`, `forbidden`, `not_found` albo `conflict`.

| Operacja | Zachowanie poza regułami PWA |
|---|---|
| `plan.create` | plan dostaje `id` z telefonu; istniejące własne id odpowiada ponownie `applied` |
| `plan.update` | `superseded` (z `current`), gdy `at` jest starsze niż `updatedAt` planu; brakujący plan to `not_found` |
| `plan.newVersion` | `id` planu; brakujący plan to `not_found`, plan, którego użytkownik nie może edytować, `forbidden`; nigdy `superseded` (`updatedAt` planu nie cofa się); powtórzony `opId` to `duplicate` |
| `plan.delete` | brakujący plan to `applied` (nie ma czego usuwać) |
| `plan.duplicate` | `id` kopii, `sourceId`, `name` z telefonu |
| `plan.favorite` | niewidoczny albo brakujący plan to `not_found` |
| `plan.unfavorite` | brakujący plan to `applied` |

Aplikacja sprawdza te same reguły przed zapisem lokalnym (nazwa, ćwiczenia, autor, publiczne
ćwiczenia, nazwa zajęta wśród znanych planów), więc odmowa jest rzadka; gdy przyjdzie, pull
przywraca stan serwera.

## Skutki uboczne

- **Wersje.** Utworzenie (i kopia) zapisuje wersję 1 i `currentVersion` = 1. Zmiana przepisuje
  wiersz bieżącej wersji; tylko „nowa wersja” dodaje wiersz i podnosi `currentVersion`. Każda
  wersja zachowuje nazwy ćwiczeń ze swojej migawki. `GET /api/plans/{id}/history` zwraca wersje od
  najnowszej z `isCurrent` i zakończonymi treningami użytkownika na każdej: trening należy do
  swojego `workoutPlanVersion`, a gdy jest pusty (zrobiony przed wersjami), do wersji bieżącej w
  jego `workoutDate` (ta sama funkcja w obu klientach, fixture `planWorkoutVersion`). Plan, którego
  bieżąca wersja nie ma jeszcze wiersza, pokazuje w niej swój obecny stan.
- **Treningi.** Trening wystartowany z planu zapisuje `currentVersion` planu jako
  `workoutPlanVersion` (serwer uzupełnia, gdy klient go nie wyśle).
- **Log synchronizacji.** Triggery bazy zapisują `sync_changes` przy każdej zmianie
  `workout_plans`, `workout_plan_items` i `user_favorite_plans`: dla autora i dla wszystkich, gdy
  plan jest wbudowany albo publiczny (przed zmianą i po niej, więc plan, który przestał być
  publiczny, znika z telefonów innych). Gwiazdka trafia do logu tylko jej użytkownika. Pull
  podaje plan, który przestał być widoczny, jako usunięcie.

## Czego testy e2e nie pokrywają i dlaczego

- **Kroki admina** (`isGlobal`, zmiana albo usunięcie planu wbudowanego jako admin, jego historia):
  żadna trasa nie robi z użytkownika admina, a testy e2e nie dodają trasy tylko dla testów
  (ADR 010). Pokrywa je `plan.service.test.ts`.
- **Praca bez sieci w aplikacji** i komunikat PWA o braku sieci: to cecha klientów, nie API;
  kolejka wysyłki aplikacji jest w [procesie synchronizacji](../sync/process.md).
- **Wyścig** `Plan został w tym samym czasie zmieniony gdzie indziej, spróbuj ponownie` i limit 999 kopii: nie da
  się ich niezawodnie osiągnąć przez API.
- **Plany z dniami** (`programId`, `programName`, `dayName`, `dayOrder`, ADR 065): jeszcze nie w
  kolekcji; pokrywają je `plan.service.test.ts`, `plan.controller.test.ts` i testy klientów.

## Otwarte pytania i ustalenia

- PWA czyta `err.message` z odpowiedzi błędu, a API wysyła `error`: użytkownik widzi tylko
  „Nie udało się utworzyć planu” / „Nie udało się zapisać planu” / „Nie udało się skopiować planu”, nigdy powodu
  (zajęta nazwa, prywatne ćwiczenie). Aplikacja pokazuje własny komunikat lokalny.
- Formularz PWA wysyła `isGlobal` przy każdym zapisie admina, a serwer robi plan publicznym za
  każdym razem, gdy `isGlobal` przyjdzie w `PUT`: admin, który edytuje w PWA własny prywatny
  plan, upublicznia go. Aplikacja wysyła `isGlobal` tylko po zmianie. Nie ustalono, które
  zachowanie jest właściwe.
- `backend/src/modules/plan/API.md` i `docs/modules/plan.md` nazywają kopię `(copy)`; kod nazywa
  ją `(kopia)`.
