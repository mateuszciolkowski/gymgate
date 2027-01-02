---
id: workout
diagrams:
  - overview
  - stage-start
  - stage-during
  - stage-finish
  - stage-after
  - stage-reopen
collection: workout.postman_collection.json
statuses: backend/prisma/schema.prisma:WorkoutStatus
code:
  - backend/src/modules/workout/workout.routes.ts
  - backend/src/modules/workout/workout.controller.ts
  - backend/src/modules/workout/workout.service.ts
  - backend/src/modules/workout/workout.repository.ts
  - backend/src/modules/workout/workout.schema.ts
  - backend/src/modules/sync/sync.service.ts
  - backend/src/modules/sync/sync.schema.ts
  - frontend/src/contexts/data/useWorkoutActions.ts
  - frontend/src/contexts/data/useWorkoutItemActions.ts
  - frontend/src/contexts/data/useDataStore.ts
  - frontend/src/features/workouts/components/workout-detail/WorkoutDetailScreen.tsx
  - frontend/src/features/workouts/components/workout-detail/useWorkoutCompletion.ts
  - frontend/src/utils/completionPlan.ts
  - frontend/src/components/app/AuthenticatedApp.tsx
  - frontend/src/utils/workoutTimer.ts
  - mobile/src/db/repositories/workouts.ts
  - mobile/src/db/repositories/items.ts
  - mobile/src/db/repositories/sets.ts
  - mobile/src/db/repositories/notes.ts
  - mobile/src/domain/validation.ts
  - mobile/src/domain/planNext.ts
  - mobile/src/domain/previousSets.ts
  - mobile/src/domain/workoutEdit.ts
  - mobile/src/domain/workoutTimer.ts
  - mobile/src/domain/stats.ts
  - mobile/src/features/workouts/WorkoutScreen.tsx
  - mobile/src/features/workouts/useWorkoutCompletion.ts
  - mobile/src/domain/completionPlan.ts
  - mobile/src/features/workouts/AbandonedWorkoutDialog.tsx
---

# Workout

## How it works, step by step

Pictures: [`overview`](diagrams/en/overview.svg) for the whole process, then one per big stage:
[`stage-start`](diagrams/en/stage-start.svg), [`stage-during`](diagrams/en/stage-during.svg),
[`stage-finish`](diagrams/en/stage-finish.svg), [`stage-after`](diagrams/en/stage-after.svg),
[`stage-reopen`](diagrams/en/stage-reopen.svg)
(Polish: the same names under [pl](diagrams/pl/overview.svg)). A workout has one of two
statuses: **in progress** or **finished**. It moves from in progress to finished, and back only with "Wróć do treningu" in the summary.
Both clients do the same steps and save every change on the device before sending it (ADR 124);
the PWA then sends it at once over REST, the app in its next sync. What could not be sent waits in a queue.

1. **Start.** You start a workout, empty or from a training plan you can see (your own, a
   built-in one or a public one). "Nowy trening" shows the active plan's next day first ("Dziś: …", ADR 076) with roughly how long it takes ("ok. 50 min", ADR 126; the same on Start, nothing during the workout), its other days, your starred plans and, last, "Trenuj bez planu"; without an own plan it offers a survey that picks one, right there (ADR 141);
   "Pozostałe plany" shows your other plans and the built-in ones; one tap starts, and the line with the day and the gym opens name, gym and date with "Zmień". The Start tab (ADR 056) also starts one with one tap: up to three starred plans (else your own), the one done longest ago first, then "Trenuj" (opens "Nowy trening"); an empty workout without a plan suggests a few exercises to add with one tap; with a workout in progress it shows that workout instead, and leaving a workout goes back to the tab it was opened from, also with the browser's back in the PWA (ADR 077). After a finished workout today, from a plan or not, the Start tab offers no other one: it says "Trening zrobiony" and names the active plan's next day (ADR 098); "Trenuj" still starts one. Only the card "Luźny trening" with the user's other plans stays, and with an active plan a workout of another plan is not today's training there; it still counts towards the week (ADR 130). In the PWA, a workout that is still in progress comes back
   instead: the PWA opens it, and the server also answers a second start with that same
   workout. In both clients one tap on the same plan day opens the workout in progress, so two quick taps never
   make two workouts; another day asks first: back to the running one, or finish it and start the other, and a running one without a set is deleted (ADR 185); the "Nowy trening" sheet always starts a new one on the phone, even offline; when it reaches the
   server, the later start is the one in progress and an earlier one stays in progress too.
   The workout gets your default gym; you can pick another one (by name, street or
   city, or on a map, also with "W pobliżu"), add a missing one or choose none, at the start or
   later in editing. Everything except the map works offline.
2. **The plan.** A workout from a plan starts empty, with two buttons (ADR 083): „Dodaj wszystkie” adds all its exercises in
   plan order, „Po kolei” only the next one. A workout in progress shows one exercise at a time; the others are tabs at the top with their progress, and a superset pair shares one (ADR 109). The first unfinished exercise opens by itself, also on coming back, and the next one opens after the
   planned number of sets. When a plan exercise is missing (going one by one, removed, or added to the plan later), the client suggests it. You do it or skip it;
   a skipped exercise is remembered on the workout. Once the workout has an exercise, the "Kolejne z planu" banner names the next one, under the exercise on the screen and on top once all of them are done (ADR 090, 109); the "x z y ćwiczeń zrobione" line counts the whole plan. „Dodaj wszystkie” (only when the workout is empty) adds every remaining exercise in plan order, one by one as if
   added singly; skipped ones stay out (#337, #383, #384). When nothing is left, the plan is done. You
   can always add any other exercise from the catalogue as well. When the plan gives an exercise
   alternatives, its card's „⋯” menu offers „Zamień na alternatywę” while it has no sets: the exercise
   is removed and the chosen one takes its place and opens (#295). The same menu holds „Usuń ćwiczenie” (#304). For an exercise of the plan without a set it is „Pomiń ćwiczenie”: it is removed and remembered as skipped (ADR 144). „Zobacz historię” shows its results at every gym. The own photo, measuring in time and the superset wait behind „Więcej” in the same menu; when only one of them is available, it stands in the menu itself (ADR 151). Adding an exercise that the plan pairs in a superset adds both, framed as „⇄ ZALECANA SUPERSERIA”; both stand on one tab, e.g. „4–5 Superseria”. The menu also holds „⇄ Połącz w superserię” (pick an exercise of this workout, one of the plan, or „+ Dodaj nowe ćwiczenie”; the pair belongs to this workout only, never to the plan) and „Rozłącz superserię” (#341, ADR 043). The rest timer (when on) starts only after a set of the second exercise of a pair; sets are saved as usual. While it is off, it is offered once per device after a set, in a bar that blocks nothing. The workout's time at the top opens a timer set by hand (1 to 4 min or an own time, ADR 127), apart from the sets and the rest; it ends with the workout.
3. **Exercises and sets.** While the workout in progress is open, the screen stays on (#586). You add an exercise from the catalogue; it starts without sets. You
   add a set with its weight (0 to 9999.99 kg) and reps (1 to 10,000) in one panel at
   the bottom of the screen with −/+, digits instead of the phone keyboard and "Zapisz serię" (#262, ADR 094; the digits in the PWA on touch screens). "+ Dodaj serię"
   saves a set with the values of the last one at once, and a tap on a number corrects it (#167); without known
   values it opens the editor. "Wpisz inny wynik" opens with the last weight and reps filled in, ready to save or to type over (ADR 087). With no known weight the field is empty and saving asks for it; 0 has to be typed, except for the added load of a bodyweight exercise (ADR 091). "kg | lb" in the editor switches the
   machine to pounds: the device remembers it for that machine in that gym, the choices, −/+ and suggestions are in lb, and the
   set is still saved in kg (ADR 085); Settings → "Siłownia i jednostki" picks the unit of statistics (ADR 086, ADR 139). With "Podpowiedzi ciężaru" switched on, the exercise also says when
   to add weight, a set or a rep, and stays silent otherwise (ADR 020). For a bodyweight exercise the
   weight field is "+ obciążenie (kg)" (0 = body weight only), and with "Doliczaj moją wagę" on the
   advice counts the logged body weight, so it can propose a first added load (ADR 039). A finished workout has
   a small "Partie mięśni" button that opens a body map with the sets per muscle group; the workout
   in progress does not show it (D-58). The body
   (male or female) is picked in the training settings and kept on the device (#147). A wrong set can be corrected or deleted (in its editor or with a swipe), and a whole exercise can
   be removed with its sets; both go at once and "Cofnij" brings them back for 5 s (ADR 023).
   The rows are numbered by their place, so deleting a middle set leaves no gap.
4. **Notes.** You can write a note on an exercise. The system keeps it for the next time: when
   you add the same exercise to a later workout, the note from last time shows there once.
   Removing that exercise from the workout in progress, or that workout, keeps the note for the next time.
5. **Finishing.** Both clients refuse to finish a workout without exercises, or with an
   exercise that has no set. When only some exercises lack sets, a sheet „Ćwiczenia bez serii”
   offers to delete them and finish at once. Otherwise, when something of the plan is left, the client asks first
   and says what ("Do końca planu: 1 ćwiczenie i 2 serie.", ADR 089). When the workout in progress has had no activity for over two
   hours, the client asks whether it is over; finishing it there skips that check and records
   the time from the start to the last activity. Finishing makes the workout finished. After
   a normal finish both clients show a summary (for a workout from a plan "1 z 7 ćwiczeń z planu", time, exercises with sets and best
   set (with a „Rekord” badge for a heaviest set), a body map of the trained muscle groups behind a small button, totals, the lifted kilograms with a drawing of the thing they compare to, ADR 119, 143) computed on the device from the workout's own data; "Gotowe"
   goes back to where finishing used to go; "Wróć do treningu" makes the workout in progress again (ADR 089). The abandoned-workout dialog shows no summary.
6. **What the system does by itself.** On finishing, it recounts the records and stats of
   every exercise of the workout, keeps every exercise's note for next time and frees the
   place for a new workout. Only finished workouts count in the stats: while a workout is in
   progress nothing changes there.
7. **After the workout.** A finished workout can still be corrected: its name, date and
   duration, its sets, notes and exercises. Every change of a set, an exercise or a note
   recounts that exercise's stats at once. You can also delete the whole workout; its
   exercises' stats are recounted as if it never happened.

The rest of this section is the technical description.

## Purpose

A workout (`Workout`, `status`: `DRAFT` or `COMPLETED`) holds exercises (`WorkoutItem`) and
their sets (`WorkoutSet`). The process is every way a workout is started, filled, finished,
corrected and deleted, in both clients, and what the backend derives from it: the per-exercise
stats (`ExerciseUserStats`), the note carry-over (`ExercisePendingNote`) and the pointer to the
workout in progress (`User.activeWorkoutId`). The status moves are `DRAFT` → `COMPLETED` and, from the summary, `COMPLETED` → `DRAFT`.

Diagrams: `overview`, `stage-start`, `stage-during`, `stage-finish`, `stage-after`, `stage-reopen` — the
sources are `diagrams/<name>.diagram.toml`, the built `.bpmn` and `.svg` are in `diagrams/pl/`
and `diagrams/en/` (see `../README.md`). Tests:
[`e2e/workout.postman_collection.json`](e2e/workout.postman_collection.json).

## Actors

| Lane | Who | How |
|---|---|---|
| User (PWA) | the account owner in the browser | REST under `/api/workouts`, `Authorization: Bearer` from `POST /api/auth/login` |
| User (app) | the account owner in the native app | every write is an operation of `POST /api/sync/push`; reads use the local database filled by `GET /api/sync/pull` |
| System | the backend, inside the same transaction as the write | none |

Every workout, exercise and set belongs to one user; another user's record answers 403, a
missing one 404.

## Triggers

| Step | PWA | App (`POST /api/sync/push` operation) |
|---|---|---|
| Start a workout | `POST /api/workouts` (`workoutPlanId` optional) | `workout.create` |
| Go back to the workout in progress | `GET /api/workouts/active` | the local pointer, no request |
| Skip a plan exercise | `POST /api/workouts/{id}/skip-plan-exercise` | `workout.skipPlanExercise` |
| Add an exercise | `POST /api/workouts/{workoutId}/exercises` | `item.add` |
| Write a note | `PATCH /api/workouts/items/{itemId}` (`notes`) | `item.update` |
| Remove an exercise | `DELETE /api/workouts/items/{itemId}` | `item.delete` |
| Add a set | `POST /api/workouts/items/{itemId}/sets` | `set.add` |
| Correct a set | `PATCH /api/workouts/sets/{setId}` | `set.update` |
| Delete a set | `DELETE /api/workouts/sets/{setId}` | `set.delete` |
| Finish | `PATCH /api/workouts/{id}` with `status: COMPLETED` | `workout.complete` |
| Go back to a finished workout | `PATCH /api/workouts/{id}` with `status: DRAFT` | `workout.reopen` |
| Correct name, date, duration, notes | `PATCH /api/workouts/{id}` | `workout.update` |
| Delete the workout | `DELETE /api/workouts/{id}` | `workout.delete` |

Not called by either client, kept for other callers: `GET /api/workouts/{id}/next-from-plan`
(both clients compute the suggestion themselves: `WorkoutDetailScreen.tsx` and
`mobile/src/domain/planNext.ts`) and `DELETE /api/workouts/active`. The stats are read with
`GET /api/workouts/stats/exercise/{exerciseId}`, `/stats/all`, `/stats/overview` and
`/stats/progression/{exerciseId}`; the app computes the same numbers locally
(`mobile/src/domain/stats.ts`).

## Rules

### Start and the workout in progress

- `POST /api/workouts` locks the user row. With a `clientId` already used, it returns that
  workout. Otherwise, when `activeWorkoutId` points to a `DRAFT`, it returns that workout
  (201, the request body is ignored, a `workoutPlanId` too), unless the sent one began offline:
  it arrives over a minute after its `startedAt`, and that start is over a minute away from the
  running one's. Then it is a workout of its own, and the later start is the one in progress.
  In every other case it creates a new `DRAFT` and makes it the one in progress.
- `startedAt` (optional) of `POST /api/workouts` is the real start of a workout begun offline and is stored as `createdAt`,
  so the timer keeps counting after the sync; a future time becomes now, one older than a year is ignored.
- `startedAt` of `PATCH` / `workout.update` corrects the start of a finished workout (`createdAt`), never to the future.
- A change that waited in the PWA's queue says how long (`changeAgeMs`). When the record was changed over two minutes
  after it was made, the newer version stays (200). Finishing always finishes the workout (ADR 181).
- `workoutPlanId` must name a plan the user can see: own, built-in or public; else
  `404 Nie znaleziono planu`.
  The id of a built-in `<series> - vN` plan merged into one plan by #338 (a workout queued
  offline before that deploy) links to the merged plan and that plan's version N instead.
  A sent `workoutPlanVersion` above the plan's `currentVersion` is capped at it.
- `outsideGoal` (optional, ADR 125): stored, but since ADR 130 it changes nothing: every finished workout counts.
  Omitted on create = the plan's value (false without a plan), omitted on `PATCH` / `workout.update` = unchanged.
- `gymId` links a gym the user can see and copies its name to `gymName`; any other gym is not
  linked, but the workout is saved. A changed `gymName` without `gymId` drops the link (ADR 018).
- `GET /api/workouts/active` clears a pointer to a missing or `COMPLETED` workout and answers
  `activeWorkoutId: null`.
- `workout.create` always creates the workout (its `id` comes from the phone). It becomes the
  one in progress unless the current one is a `DRAFT` started later. A start older than a
  year is rejected (`stale_start`); the mechanics of pushing belong to the
  [sync process](../sync/process.md).

### Plan guidance

- The suggestion is the first plan exercise, in `orderInPlan`, that is neither in the workout
  nor in `skippedPlanExerciseIds`. One of its `alternativeExerciseIds` in the workout counts as
  the exercise itself (#295). The plan is read live, not copied.
- „Zamień” is an ordinary delete of the item and add of the chosen exercise (`item.delete` and
  `item.add` in the app, the item routes in the PWA) with the old `orderInWorkout`; no new endpoint.
- A superset is `supersetGroup` on both items (`item.update` with only that field in the app,
  `PATCH /api/workouts/items/:itemId` in the PWA; null unlinks); no new endpoint.
- Skipping adds the exercise to `skippedPlanExerciseIds`; skipping it again changes nothing.
- The plan may change or be deleted during the workout: a skip of an exercise that left the plan is recorded, and an
  offline workout whose plan was deleted meanwhile is saved without a plan, sets included.
- Refusal: `404 Nie znaleziono ćwiczenia` (an exercise the user cannot see).

### Exercises, sets and notes

- An added exercise gets no set. Without `orderInWorkout` it goes last. Its `previousNote` is
  the pending note of that exercise, which is deleted in the same transaction. Deleting an item of a workout
  in progress, or that workout, puts an unused `previousNote` back as pending unless a newer one exists.
- A set: `weight` 0–9999.99, `repetitions` 1–10,000 or, in a timed set, `durationSeconds` 1–86,400 with 0 repetitions (ADR 128), else `400 Nieprawidłowe dane` with
  `details`. Without `setNumber` (PWA) it gets the next number; the app sends its own.
- Every change of `notes` sets the pending note of the exercise (trimmed; an empty note clears
  it). Finishing does the same for every exercise of the workout.
- An item may carry the gym machine it was done on (`gymMachineId`) and `usualRatio` (#304), on
  add and on update. Only the user's own machine is linked; another user's or a missing one is
  stored as no machine and the item is still saved. A change that does not carry these fields
  leaves them as they are. Deleting the machine leaves the item without a machine.
- A new item of a machine-type exercise (MACHINE, PLATE_LOADED, CABLE) starts on the machine,
  and with the `usualRatio`, of the newest item of that exercise at the workout's gym (a workout
  without a gym counts as the default gym), on every create path: adding, the plan, "Zamień". Never
  done at this gym, it starts on the shared machine (a cable station) another exercise of the workout is on (ADR 165). In
  the workout the user changes it with "⋯" → "Wybierz maszynę", where ready machines of the gym, shared by an admin, can be picked too (ADR 167);
  at a machine without a name the client takes the most picked ready one by itself, without a question (ADR 168), and with several to choose from
  and results here the card shows one line, "Która to maszyna?", until the first set (ADR 169); after a set far off the
  last session on that machine the card shows one line once per item, and only a tap opens "To inna maszyna?".
- The exercise card in a running workout shows the choice before the next set (ADR 101):
  "Powtórz" (the previous set, before the first one the last workout) and "Spróbuj" with how much
  more it is (only when the progression assistant has a clear reason, ADR 114; "Lżej" after a long
  break, after a raised weight that did not go twice, or after a try below the range) save in one tap, nothing is pre-selected; "Wpisz inny wynik" below opens the editor
  (client-side only, `setChoices` and `progressTip`, fixtures `shared/parity/readySet.json` and
  `progressTip.json`). "Seria 2 z 3" names the same set of the last workout, and a set far above the recent ones gets
  "600 kg? Ostatnio 60 kg. Popraw" but is saved (ADR 185, `doubtfulSet.json`). One plain line under "Seria 2 z 3" gives the last session before the first
  set and how many more after a set done as suggested. On a machine new to the
  user the line says what they lift elsewhere ("Ostatnio w „Dom”: 50 kg") and, with a known ratio, "Zacznij od" has the
  matching weight; after a first set close to the usual one the card asks once "Jest tu tak samo ciężko jak w „Dom”?"
  (ADR 166). The answer stays on the device; "Tak" sets `usualRatio`.
- An exercise measured in time (ADR 128) has "Licz czas" and the quiet "Wpisz czas" there instead. "Licz czas" opens
  the target: the time of the same set of the last workout, 0:30 the first time, changed by 5 seconds or typed (0:05 to
  60:00). "Start" ends the rest and counts up from 0:00 towards a mark at the target, with a signal at the mark; "Stop"
  saves the time held with the last weight. The target and the start are kept on the device, so a reload or another
  screen does not lose them; the counter goes away with its workout or exercise (`shared/parity/setCount.json`). "⋯" switches the exercise
  between time and repetitions.
- Refusals: `404 Trening nie znaleziony`, `404 Pozycja treningowa nie znaleziona`,
  `404 Nie znaleziono serii`; another user's workout `403 Brak uprawnień do tego treningu`,
  another user's exercise or set `403 Brak uprawnień`. The app gets the same as a rejected
  operation (`not_found`, `forbidden`, `bad_request`, `validation`).

### Finishing

- The server accepts finishing any `DRAFT`, even one without exercises. The check "every
  exercise has a set" lives in the clients only (`useWorkoutCompletion.ts` in both,
  `mobile/src/domain/validation.ts`, `completionError`), with the messages „Dodaj przynajmniej
  jedno ćwiczenie przed zakończeniem treningu.” and „Ćwiczenie "…" nie ma żadnych serii. Dodaj
  serię lub usuń to ćwiczenie.”. When only some exercises lack sets, both clients show a sheet
  „Ćwiczenia bez serii” with their names instead of that message: „Usuń puste i zakończ” deletes
  those exercises through the normal delete and then finishes, „Wróć do treningu” changes
  nothing. `planCompletion` decides (fixture `shared/parity/completionPlan.json`). A workout with
  no sets at all still only shows the message.
- The abandoned-workout dialog (`STALE_WORKOUT_MS`, two hours without activity) finishes
  without that check and sends the duration from the start to the last activity. It closes
  on the tap; the PWA brings it back only if the completion fails (#393).
- `PATCH /api/workouts/{id}` with `status: COMPLETED` on a `DRAFT`: recounts the stats of every
  exercise of the workout, sets every exercise's note as pending and clears `activeWorkoutId`
  only when it points to this workout. Finishing an older draft leaves the newer workout in
  progress.

### After the workout

- A `COMPLETED` workout takes every change: details, exercises, sets, notes. Adding or
  removing an exercise, adding, correcting or deleting a set and changing a note in it
  recounts that exercise's stats.
- Deleting a workout deletes its exercises and sets and recounts the stats of each of its
  exercises; a deleted workout answers `404 Trening nie znaleziony`. `workout.delete` and the
  other deletes of the app succeed when the record is already gone.
- "Wróć do treningu" in the summary sends `status: DRAFT` (`workout.reopen` from the app): the
  stats of its exercises are recounted without it and it becomes the workout in progress, also
  when another one was. Notes already kept for next time stay. Its duration is counted anew when
  it is finished again. A workout that is already in progress answers the app as `applied`.

## Side effects

- **Stats** (`rebuildExerciseStatsFromCompletedWorkouts`, ADR
  [005](../../adr/005-stats-rebuild.md)): always rebuilt from all `COMPLETED` workouts of the
  user, never incremented. `maxWeight` is the heaviest set (more repetitions win a tie, ADR 183) with its
  `maxWeightReps` and `maxWeightDate`; `lastWeight` / `lastReps` are the heaviest set of the
  last finished workout by date; `totalWorkouts`; `lastNote`. With no finished workout left
  the row is deleted and the endpoint answers `data: null` with
  „To twoje pierwsze wykonanie tego ćwiczenia”.
- **Sync log:** the triggers on `workouts`, `workout_items`, `workout_sets` and
  `exercise_pending_notes` write `sync_changes`, so the other client gets every change with
  `GET /api/sync/pull`. `exercise_user_stats` is not synced: the app counts its own.
- **Transactions:** every REST write runs in one transaction holding the user-row lock, like a
  push operation; a failure rolls the whole change back.

## What the e2e tests do not cover

- The client-side check before finishing (`gw.all_sets`, `gw.app_all_sets`,
  `gg:external = "device"`): it runs in the browser or on the phone, and the API accepts an
  empty workout; the collection asserts that.
- The abandoned-workout dialog: it needs two hours on the real clock; on the server it is a
  plain finish.
- `GET /api/workouts/{id}/next-from-plan` and `DELETE /api/workouts/active` are not drawn: no
  client calls them. The collection tests them without a diagram id (folders "PWA: trening z
  planu" and "PWA: powrót do trwającego treningu").
- Offline behaviour and the push mechanics (replays, superseded changes): the
  [sync process](../sync/process.md).

## Open questions

- Changing the date of a finished workout does not recount its stats: `lastWeight`,
  `lastWorkoutDate` and `maxWeightDate` stay stale until the next recount (seen on the e2e
  stack). Should a date change recount?
- Should the server refuse to finish an empty workout, as both clients do?

## ADRs

[005](../../adr/005-stats-rebuild.md) (full stats rebuild),
[006](../../adr/006-two-clients-one-backend.md) (two clients, one backend),
[010](../../adr/010-business-processes-bpmn-and-postman.md) (this folder).

---

<!-- PL -->

# Trening

## Jak to działa, krok po kroku

Rysunki: [`overview`](diagrams/pl/overview.svg) dla całego procesu, potem po jednym na duży etap:
[`stage-start`](diagrams/pl/stage-start.svg), [`stage-during`](diagrams/pl/stage-during.svg),
[`stage-finish`](diagrams/pl/stage-finish.svg), [`stage-after`](diagrams/pl/stage-after.svg),
[`stage-reopen`](diagrams/pl/stage-reopen.svg)
(po angielsku: te same nazwy w [en](diagrams/en/overview.svg)). Trening ma jeden z dwóch
statusów: **w trakcie** albo **zakończony**. Przechodzi z „w trakcie” do „zakończony”, a z powrotem tylko przez „Wróć do treningu” w podsumowaniu.
Oba klienty robią te same kroki i zapisują każdą zmianę na urządzeniu, zanim ją wyślą (ADR 124);
PWA wysyła ją potem od razu przez REST, aplikacja w najbliższej synchronizacji. Co się nie wysłało, czeka w kolejce.

1. **Start.** Zaczynasz trening, pusty albo z planu treningowego, który widzisz (własnego,
   wbudowanego albo publicznego). „Nowy trening” pokazuje dni aktywnego planu (następny jako „Dziś: …”, ADR 076, z szacowanym czasem „ok. 50 min”, ADR 126; tak samo na Starcie, a w trakcie treningu nic), plany z gwiazdką i na końcu „Trenuj bez planu”; bez własnego planu proponuje ankietę, która go od razu dobiera (ADR 141);
   „Pozostałe plany” pokazuje resztę własnych i wbudowane; jedno dotknięcie zaczyna, a linijka z dniem i siłownią otwiera przez „Zmień” nazwę, siłownię i datę. Zakładka Start (ADR 056) też zaczyna jednym dotknięciem: do trzech planów z gwiazdką (bez nich własne), najdawniej robiony pierwszy, potem „Trenuj” (otwiera „Nowy trening”); pusty trening bez planu podpowiada kilka ćwiczeń do dodania jednym dotknięciem; gdy trening trwa, pokazuje go zamiast tego, a wyjście z treningu wraca do zakładki, z której go otwarto, w PWA także przez „wstecz” przeglądarki (ADR 077). Po ukończonym dziś treningu, z planu albo nie, zakładka Start nie proponuje kolejnego: pisze „Trening zrobiony” i podaje następny dzień aktywnego planu (ADR 098); „Trenuj” dalej zaczyna nowy. Zostaje tylko karta „Luźny trening” z innymi planami użytkownika, a przy aktywnym planie trening z innego planu nie jest tam dzisiejszym treningiem; do tygodnia i tak się liczy (ADR 130). W PWA zamiast tego wraca trening, który wciąż trwa: PWA go
   otwiera, a serwer też odpowiada na drugi start tym samym treningiem. W obu klientach
   jedno dotknięcie tego samego dnia planu otwiera trwający trening, więc dwa szybkie dotknięcia nie robią dwóch
   treningów; inny dzień najpierw pyta: wrócić do trwającego czy zakończyć go i zacząć tamten, a trwający bez serii jest usuwany (ADR 185); okno „Nowy trening” zawsze zaczyna nowy na telefonie, także bez sieci; gdy dotrze do serwera, trwającym jest późniejszy
   start, a wcześniejszy też zostaje w trakcie. Trening dostaje Twoją siłownię domyślną; możesz
   wybrać inną (po nazwie, ulicy albo mieście, albo na mapie, także przez
   „W pobliżu”), dodać brakującą albo nie wybrać żadnej, na początku albo później w edycji. Bez
   sieci działa wszystko poza mapą.
2. **Plan.** Trening z planu zaczyna się pusty, z dwoma przyciskami (ADR 083): „Dodaj wszystkie” dodaje wszystkie ćwiczenia w kolejności
   planu, „Po kolei” tylko następne. Trening w toku pokazuje jedno ćwiczenie naraz; pozostałe są zakładkami na górze ze swoim postępem, a para superserii ma jedną wspólną (ADR 109). Pierwsze niezrobione ćwiczenie otwiera się samo, także po powrocie, a następne po zaplanowanej liczbie
   serii. Gdy ćwiczenia z planu brakuje (przy „Po kolei”, usunięte albo dodane do planu później), klient je podpowiada. Robisz je albo pomijasz; pominięte
   ćwiczenie trening zapamiętuje. Gdy trening ma już ćwiczenie, następne nazywa baner „Kolejne z planu”, pod ćwiczeniem z ekranu, a na górze, gdy wszystkie są zrobione (ADR 090, 109); linia „x z y ćwiczeń zrobione” liczy cały plan. „Dodaj wszystkie” (tylko gdy trening jest pusty) dodaje wszystkie pozostałe ćwiczenia w kolejności planu, jedno po drugim jak
   pojedynczo; pominięte zostają poza (#337, #383, #384). Gdy nic nie zostało, plan jest zrobiony. Zawsze możesz też
   dodać dowolne inne ćwiczenie z katalogu. Gdy plan daje ćwiczeniu alternatywy, menu „⋯” jego karty ma
   „Zamień na alternatywę”, dopóki nie ma serii: ćwiczenie znika, a wybrane wchodzi na jego miejsce i się otwiera (#295). To samo menu ma „Usuń ćwiczenie” (#304). Dla ćwiczenia z planu bez serii jest to „Pomiń ćwiczenie”: znika i zostaje zapamiętane jako pominięte (ADR 144). „Zobacz historię” pokazuje jego wyniki na każdej siłowni. Własne zdjęcie, zapis czasu i superseria czekają pod „Więcej” w tym samym menu; gdy dostępne jest tylko jedno z nich, stoi od razu w menu (ADR 151). Dodanie ćwiczenia, które plan łączy w superserię, dodaje oba, w ramce „⇄ ZALECANA SUPERSERIA”; oba są w jednej zakładce, np. „4–5 Superseria”. Menu ma też „⇄ Połącz w superserię” (ćwiczenie z tego treningu, z planu albo „+ Dodaj nowe ćwiczenie”; para jest tylko w tym treningu, nigdy w planie) i „Rozłącz superserię” (#341, ADR 043). Odliczanie przerwy (gdy włączony) startuje dopiero po serii drugiego ćwiczenia pary; serie zapisują się jak zwykle. Gdy jest wyłączony, propozycja pojawia się raz na urządzenie po serii, w pasku, który niczego nie blokuje. Czas treningu na górze otwiera timer ustawiany ręcznie (1 do 4 min albo własny czas, ADR 127), niezależny od serii i przerwy; kończy się razem z treningiem.
3. **Ćwiczenia i serie.** Gdy trening w toku jest otwarty, ekran nie gaśnie (#586). Dodajesz ćwiczenie z katalogu; zaczyna się bez serii. Dodajesz serię
   z ciężarem (od 0 do 9999,99 kg) i powtórzeniami (od 1 do 10 000); wpisujesz je w jednym panelu
   na dole ekranu z −/+, cyframi zamiast klawiatury telefonu i „Zapisz serię” (#262, ADR 094; cyfry w PWA na ekranach dotykowych). „+ Dodaj serię”
   od razu zapisuje serię z wartościami ostatniej, a dotknięcie liczby ją poprawia (#167); bez znanych
   wartości otwiera edytor. „Wpisz inny wynik” otwiera się z wpisanym ostatnim ciężarem i powtórzeniami, do zapisania od razu albo zastąpienia (ADR 087). Bez znanego ciężaru pole jest puste, a zapis o niego prosi; 0 trzeba wpisać, poza dodatkowym obciążeniem w ćwiczeniu z masą ciała (ADR 091). „kg | lb” w edytorze przełącza maszynę
   na funty: urządzenie pamięta to dla tej maszyny w tej siłowni, wybory, −/+ i sugestie są w lb, a seria i tak zapisuje się w kg
   (ADR 085); Ustawienia → „Siłownia i jednostki” wybierają jednostkę statystyk (ADR 086, ADR 139). Przy włączonych „Sugestiach progresu” ćwiczenie mówi też,
   kiedy dołożyć ciężar, serię albo powtórzenie, a w innym przypadku milczy (ADR 020). Przy ćwiczeniu z masą
   ciała pole ciężaru to „+ obciążenie (kg)” (0 = sama masa ciała), a przy włączonym „Doliczaj moją wagę”
   rada liczy wpisaną wagę ciała, więc może zaproponować pierwsze obciążenie (ADR 039). Zakończony trening
   ma mały przycisk „Partie mięśni”, który otwiera sylwetkę z liczbą serii na partię; trwający
   trening go nie pokazuje (D-58). Sylwetkę
   (mężczyzna albo kobieta) wybiera się w ustawieniach treningu i zostaje na urządzeniu (#147). Błędną serię można poprawić albo usunąć (w jej edytorze lub przesunięciem), a całe ćwiczenie
   usunąć razem z seriami; znikają od razu, a „Cofnij” przywraca je przez 5 s (ADR 023).
   Wiersze mają numery według miejsca, więc po usunięciu środkowej serii nie ma luki.
4. **Notatki.** Do ćwiczenia możesz zapisać notatkę. System odkłada ją na następny raz: gdy
   dodasz to samo ćwiczenie do późniejszego treningu, notatka z poprzedniego razu pokaże się
   tam jeden raz. Usunięcie tego ćwiczenia z trwającego treningu albo całego treningu zostawia notatkę na następny raz.
5. **Zakończenie.** Oba klienty nie pozwalają zakończyć treningu bez ćwiczeń ani z ćwiczeniem
   bez serii. Gdy tylko część ćwiczeń nie ma serii, okno „Ćwiczenia bez serii”
   proponuje je usunąć i od razu zakończyć trening. W innym razie, gdy z planu coś zostało, klient najpierw pyta
   i mówi co („Do końca planu: 1 ćwiczenie i 2 serie.”, ADR 089). Gdy trwający trening nie ma żadnej aktywności od ponad dwóch godzin, klient pyta,
   czy się skończył; zakończenie w tym oknie pomija to sprawdzenie i zapisuje czas od startu do
   ostatniej aktywności. Zakończenie zmienia trening w zakończony. Po zwykłym zakończeniu oba
   klienty pokazują podsumowanie (przy treningu z planu „1 z 7 ćwiczeń z planu”, czas, ćwiczenia z seriami i najlepszą serią,
   sylwetkę z trenowanymi partiami mięśni pod małym przyciskiem, sumy, podniesione kilogramy z rysunkiem rzeczy, do której się porównują, ADR 119, 143) liczone na urządzeniu z danych treningu; „Gotowe” wraca tam, gdzie
   wcześniej prowadziło zakończenie, a „Wróć do treningu” sprawia, że trening znów trwa (ADR 089). Okno porzuconego treningu nie pokazuje podsumowania.
6. **Co system robi sam.** Przy zakończeniu przelicza rekordy i statystyki każdego ćwiczenia
   treningu, odkłada notatkę każdego ćwiczenia na następny raz i zwalnia miejsce na nowy
   trening. W statystykach liczą się tylko zakończone treningi: póki trening trwa, nic się tam
   nie zmienia.
7. **Po treningu.** Zakończony trening wciąż można poprawić: nazwę, datę i czas trwania, serie,
   notatki i ćwiczenia. Każda zmiana serii, ćwiczenia albo notatki od razu przelicza
   statystyki tego ćwiczenia. Możesz też usunąć cały trening; statystyki jego ćwiczeń
   przeliczają się tak, jakby go nie było.

Dalsza część to opis techniczny.

## Cel

Trening (`Workout`, `status`: `DRAFT` albo `COMPLETED`) zawiera ćwiczenia (`WorkoutItem`) i ich
serie (`WorkoutSet`). Proces to każdy sposób, w jaki trening się zaczyna, wypełnia, kończy,
poprawia i usuwa, w obu klientach, oraz to, co backend z niego wylicza: statystyki ćwiczeń
(`ExerciseUserStats`), przenoszenie notatek (`ExercisePendingNote`) i wskaźnik trwającego
treningu (`User.activeWorkoutId`). Zmiany statusu to `DRAFT` → `COMPLETED` i, z podsumowania, `COMPLETED` → `DRAFT`.

Diagramy: `overview`, `stage-start`, `stage-during`, `stage-finish`, `stage-after`, `stage-reopen` — źródła to
`diagrams/<name>.diagram.toml`, zbudowane `.bpmn` i `.svg` są w `diagrams/pl/` i
`diagrams/en/` (zobacz `../README.md`). Testy:
[`e2e/workout.postman_collection.json`](e2e/workout.postman_collection.json).

## Aktorzy

| Tor | Kto | Jak |
|---|---|---|
| Użytkownik (PWA) | właściciel konta w przeglądarce | REST pod `/api/workouts`, `Authorization: Bearer` z `POST /api/auth/login` |
| Użytkownik (aplikacja) | właściciel konta w aplikacji natywnej | każdy zapis to operacja `POST /api/sync/push`; odczyt z lokalnej bazy wypełnianej przez `GET /api/sync/pull` |
| System | backend, w tej samej transakcji co zapis | brak |

Każdy trening, ćwiczenie i seria należą do jednego użytkownika; cudzy rekord odpowiada 403,
brakujący 404.

## Wyzwalacze

| Krok | PWA | Aplikacja (operacja `POST /api/sync/push`) |
|---|---|---|
| Zacznij trening | `POST /api/workouts` (`workoutPlanId` opcjonalnie) | `workout.create` |
| Wróć do trwającego treningu | `GET /api/workouts/active` | lokalny wskaźnik, bez requestu |
| Pomiń ćwiczenie planu | `POST /api/workouts/{id}/skip-plan-exercise` | `workout.skipPlanExercise` |
| Dodaj ćwiczenie | `POST /api/workouts/{workoutId}/exercises` | `item.add` |
| Zapisz notatkę | `PATCH /api/workouts/items/{itemId}` (`notes`) | `item.update` |
| Usuń ćwiczenie | `DELETE /api/workouts/items/{itemId}` | `item.delete` |
| Dodaj serię | `POST /api/workouts/items/{itemId}/sets` | `set.add` |
| Popraw serię | `PATCH /api/workouts/sets/{setId}` | `set.update` |
| Usuń serię | `DELETE /api/workouts/sets/{setId}` | `set.delete` |
| Zakończ | `PATCH /api/workouts/{id}` ze `status: COMPLETED` | `workout.complete` |
| Wróć do zakończonego treningu | `PATCH /api/workouts/{id}` ze `status: DRAFT` | `workout.reopen` |
| Popraw nazwę, datę, czas, notatki | `PATCH /api/workouts/{id}` | `workout.update` |
| Usuń trening | `DELETE /api/workouts/{id}` | `workout.delete` |

Żaden klient tego nie woła, zostaje dla innych wywołujących: `GET /api/workouts/{id}/next-from-plan`
(oba klienty liczą podpowiedź same: `WorkoutDetailScreen.tsx` i
`mobile/src/domain/planNext.ts`) oraz `DELETE /api/workouts/active`. Statystyki czyta się przez
`GET /api/workouts/stats/exercise/{exerciseId}`, `/stats/all`, `/stats/overview` i
`/stats/progression/{exerciseId}`; aplikacja liczy te same liczby lokalnie
(`mobile/src/domain/stats.ts`).

## Reguły

### Start i trwający trening

- `POST /api/workouts` blokuje wiersz użytkownika. Z już użytym `clientId` zwraca tamten
  trening. W przeciwnym razie, gdy `activeWorkoutId` wskazuje `DRAFT`, zwraca ten trening
  (201, treść żądania jest pomijana, także `workoutPlanId`), chyba że wysłany zaczął się offline:
  dociera ponad minutę po swoim `startedAt`, a ten start dzieli ponad minuta od startu trwającego.
  Wtedy jest osobnym treningiem, a trwającym zostaje ten zaczęty później.
  W każdym innym przypadku powstaje nowy `DRAFT` i staje się trwającym.
- `startedAt` (opcjonalne) w `POST /api/workouts` to prawdziwy start treningu zaczętego offline i zapisuje się jako
  `createdAt`, więc licznik po synchronizacji liczy dalej; przyszły czas staje się bieżącym, starszy niż rok jest pomijany.
- `startedAt` w `PATCH` / `workout.update` poprawia start zakończonego treningu (`createdAt`), nigdy na przyszły.
- Zmiana, która czekała w kolejce PWA, mówi, jak długo (`changeAgeMs`). Gdy rekord zmieniono ponad dwie minuty po jej
  zrobieniu, zostaje nowsza wersja (200). Zakończenie zawsze kończy trening (ADR 181).
- `workoutPlanId` musi wskazywać plan, który użytkownik widzi: własny, wbudowany albo
  publiczny; inaczej `404 Nie znaleziono planu`.
  Id wbudowanego planu `<series> - vN` scalonego w jeden plan przez #338 (trening czekający
  offline z sprzed tego wdrożenia) wiąże trening ze scalonym planem i jego wersją N.
  Wysłane `workoutPlanVersion` wyższe niż `currentVersion` planu jest do niego przycinane.
- `outsideGoal` (opcjonalne, ADR 125): zapisywane, ale od ADR 130 nic nie zmienia: liczy się każdy ukończony trening.
  Pominięte przy tworzeniu = wartość z planu (bez planu false), pominięte w `PATCH` / `workout.update` = bez zmian.
- `gymId` wiąże trening z siłownią widoczną dla użytkownika i kopiuje jej nazwę do `gymName`; inna
  siłownia nie jest podpinana, ale trening się zapisuje. Zmienione `gymName` bez `gymId` usuwa
  powiązanie (ADR 018).
- `GET /api/workouts/active` czyści wskaźnik na brakujący albo `COMPLETED` trening i odpowiada
  `activeWorkoutId: null`.
- `workout.create` zawsze tworzy trening (jego `id` pochodzi z telefonu). Staje się trwającym,
  chyba że obecny to `DRAFT` zaczęty później. Start starszy niż rok jest odrzucany
  (`stale_start`); mechanika pusha należy do [procesu synchronizacji](../sync/process.md).

### Prowadzenie planem

- Podpowiedź to pierwsze ćwiczenie planu, w `orderInPlan`, którego nie ma ani w treningu, ani
  w `skippedPlanExerciseIds`. Jedna z jego `alternativeExerciseIds` w treningu liczy się jak samo
  ćwiczenie (#295). Plan jest czytany na żywo, nie kopiowany.
- „Zamień” to zwykłe usunięcie pozycji i dodanie wybranego ćwiczenia (`item.delete` i `item.add`
  w aplikacji, trasy pozycji w PWA) ze starym `orderInWorkout`; bez nowego endpointu.
- Superseria to `supersetGroup` na obu pozycjach (`item.update` tylko z tym polem w aplikacji,
  `PATCH /api/workouts/items/:itemId` w PWA; null rozłącza); bez nowego endpointu.
- Pominięcie dodaje ćwiczenie do `skippedPlanExerciseIds`; ponowne pominięcie niczego nie zmienia.
- Plan może się zmienić albo zniknąć w trakcie treningu: pominięcie ćwiczenia, którego nie ma już w planie, jest zapisywane,
  a trening offline z planu usuniętego w międzyczasie zapisuje się bez planu, razem z seriami.
- Odmowa: `404 Nie znaleziono ćwiczenia` (ćwiczenie niewidoczne dla użytkownika).

### Ćwiczenia, serie i notatki

- Dodane ćwiczenie nie dostaje serii. Bez `orderInWorkout` trafia na koniec. Jego
  `previousNote` to odłożona notatka tego ćwiczenia, usuwana w tej samej transakcji. Usunięcie ćwiczenia
  z trwającego treningu albo całego takiego treningu odkłada niewykorzystaną `previousNote` z powrotem, chyba że jest już nowsza.
- Seria: `weight` 0–9999,99, `repetitions` 1–10 000 albo, w serii na czas, `durationSeconds` 1–86 400 z 0 powtórzeń (ADR 128), inaczej `400 Nieprawidłowe dane` z
  `details`. Bez `setNumber` (PWA) dostaje kolejny numer; aplikacja wysyła własny.
- Każda zmiana `notes` ustawia odłożoną notatkę ćwiczenia (przyciętą; pusta notatka ją czyści).
  Zakończenie robi to samo dla każdego ćwiczenia treningu.
- Pozycja może nieść maszynę, na której ją zrobiono (`gymMachineId`), i `usualRatio` (#304),
  przy dodaniu i przy zmianie. Wiązana jest tylko własna maszyna użytkownika; cudza albo
  nieistniejąca zapisuje się jako brak maszyny, a pozycja i tak się zapisuje. Zmiana bez tych pól
  zostawia je bez zmian. Usunięcie maszyny zostawia pozycję bez maszyny.
- Nowa pozycja ćwiczenia maszynowego (MACHINE, PLATE_LOADED, CABLE) zaczyna na maszynie, razem
  z `usualRatio`, najnowszej pozycji tego ćwiczenia na siłowni treningu (trening bez siłowni
  liczy się jako domyślna siłownia), na każdej ścieżce tworzenia: dodanie, plan, „Zamień”. Nierobione
  na tej siłowni zaczyna na wspólnej maszynie (bramie), na której jest inne ćwiczenie treningu (ADR 165). Na
  treningu użytkownik zmienia ją przez „⋯” → „Wybierz maszynę”, gdzie są też gotowe maszyny siłowni udostępnione przez administratora (ADR 167);
  przy maszynie bez nazwy klient sam bierze najczęściej wybieraną gotową, bez pytania (ADR 168), a przy kilku do wyboru
  i wynikach tutaj karta pokazuje jedną linijkę „Która to maszyna?” do pierwszej serii (ADR 169); po serii mocno innej niż
  ostatnia sesja na tej maszynie karta pokazuje raz na pozycję jedną linijkę, a „To inna maszyna?” otwiera dopiero dotknięcie.
- Karta ćwiczenia w trwającym treningu pokazuje wybór przed następną serią (ADR 101):
  „Powtórz” (poprzednia seria, a przed pierwszą ostatni trening) i „Spróbuj” z dopiskiem, o ile
  więcej (tylko gdy asystent progresji ma jasny powód, ADR 114; „Lżej” po długiej przerwie, po
  podniesionym ciężarze, który dwa razy nie poszedł, albo po próbie poniżej zakresu) zapisują jednym dotknięciem, nic nie jest zaznaczone; „Wpisz inny wynik” niżej otwiera
  edytor (tylko po stronie klienta, `setChoices` i `progressTip`, fixture `shared/parity/readySet.json`
  i `progressTip.json`). „Seria 2 z 3” podaje tę samą serię z ostatniego treningu, a seria mocno większa niż ostatnie dostaje
  „600 kg? Ostatnio 60 kg. Popraw”, ale się zapisuje (ADR 185, `doubtfulSet.json`). Jedna zwykła linijka pod „Seria 2 z 3” podaje ostatni trening przed pierwszą
  serią, a po serii zrobionej jak w propozycji, ile jeszcze razy. Na maszynie nowej dla
  użytkownika linijka mówi, ile podnosi gdzie indziej („Ostatnio w „Dom”: 50 kg”), a przy znanym przełożeniu „Zacznij od”
  ma pasujący ciężar; po pierwszej serii zbliżonej do zwykłej karta pyta raz „Jest tu tak samo ciężko jak w „Dom”?”
  (ADR 166). Odpowiedź zostaje na urządzeniu; „Tak” ustawia `usualRatio`.
- Ćwiczenie mierzone czasem (ADR 128) ma w tym miejscu „Licz czas” i spokojniejsze „Wpisz czas”. „Licz czas”
  otwiera cel: czas tej samej serii z ostatniego treningu, a za pierwszym razem 0:30, zmieniany o 5 sekund albo wpisany
  (od 0:05 do 60:00). „Start” kończy przerwę i liczy w górę od 0:00 do znaku przy celu, przy znaku jest sygnał; „Stop”
  zapisuje wytrzymany czas z ostatnim ciężarem. Cel i początek są zapisane na urządzeniu, więc odświeżenie ani inny
  ekran ich nie gubią; licznik znika razem ze swoim treningiem albo ćwiczeniem (`shared/parity/setCount.json`). „⋯” przełącza ćwiczenie
  między czasem a powtórzeniami.
- Odmowy: `404 Trening nie znaleziony`, `404 Pozycja treningowa nie znaleziona`,
  `404 Nie znaleziono serii`; cudzy trening `403 Brak uprawnień do tego treningu`,
  cudze ćwiczenie albo seria `403 Brak uprawnień`. Aplikacja dostaje to samo jako odrzuconą
  operację (`not_found`, `forbidden`, `bad_request`, `validation`).

### Zakończenie

- Serwer przyjmuje zakończenie każdego `DRAFT`, także bez ćwiczeń. Sprawdzenie „każde ćwiczenie
  ma serię” jest tylko w klientach (`useWorkoutCompletion.ts` w obu,
  `mobile/src/domain/validation.ts`, `completionError`), z komunikatami „Dodaj przynajmniej
  jedno ćwiczenie przed zakończeniem treningu.” i „Ćwiczenie "…" nie ma żadnych serii. Dodaj
  serię lub usuń to ćwiczenie.”. Gdy tylko część ćwiczeń nie ma serii, oba klienty zamiast
  komunikatu pokazują okno „Ćwiczenia bez serii” z ich nazwami: „Usuń puste i zakończ” usuwa te
  ćwiczenia zwykłym usunięciem i kończy trening, „Wróć do treningu” nic nie zmienia. Decyzję
  podejmuje `planCompletion` (fixture `shared/parity/completionPlan.json`). Trening bez żadnej
  serii dalej tylko pokazuje komunikat.
- Okno porzuconego treningu (`STALE_WORKOUT_MS`, dwie godziny bez aktywności) kończy bez tego
  sprawdzenia i wysyła czas od startu do ostatniej aktywności. Zamyka się od razu po dotknięciu;
  PWA pokazuje je ponownie tylko wtedy, gdy zakończenie się nie uda (#393).
- `PATCH /api/workouts/{id}` ze `status: COMPLETED` na `DRAFT`: przelicza statystyki każdego
  ćwiczenia treningu, odkłada notatkę każdego ćwiczenia i czyści `activeWorkoutId` tylko wtedy,
  gdy wskazuje ten trening. Zakończenie starszego szkicu zostawia nowszy trening w trakcie.

### Po treningu

- Trening `COMPLETED` przyjmuje każdą zmianę: dane, ćwiczenia, serie, notatki. Dodanie albo
  usunięcie ćwiczenia, dodanie, poprawa albo usunięcie serii i zmiana notatki w nim przeliczają
  statystyki tego ćwiczenia.
- Usunięcie treningu usuwa jego ćwiczenia i serie i przelicza statystyki każdego jego
  ćwiczenia; usunięty trening odpowiada `404 Trening nie znaleziony`. `workout.delete` i inne
  usunięcia aplikacji kończą się sukcesem, gdy rekordu już nie ma.
- „Wróć do treningu” w podsumowaniu wysyła `status: DRAFT` (`workout.reopen` z aplikacji):
  statystyki jego ćwiczeń są przeliczane bez niego, a on staje się trwającym treningiem, także
  gdy trwał inny. Notatki odłożone na następny raz zostają. Czas trwania liczy się od nowa przy
  ponownym zakończeniu. Trening, który już trwa, daje aplikacji wynik `applied`.

## Skutki uboczne

- **Statystyki** (`rebuildExerciseStatsFromCompletedWorkouts`, ADR
  [005](../../adr/005-stats-rebuild.md)): zawsze budowane od nowa ze wszystkich treningów
  `COMPLETED` użytkownika, nigdy nie dopisywane. `maxWeight` to najcięższa seria (przy remisie
  wygrywa więcej powtórzeń, ADR 183) z jej `maxWeightReps` i `maxWeightDate`; `lastWeight` / `lastReps` to
  najcięższa seria ostatniego zakończonego treningu według daty; `totalWorkouts`; `lastNote`.
  Gdy nie zostaje żaden zakończony trening, wiersz jest usuwany, a endpoint odpowiada
  `data: null` z „To twoje pierwsze wykonanie tego ćwiczenia”.
- **Sync log:** triggery na `workouts`, `workout_items`, `workout_sets` i
  `exercise_pending_notes` zapisują `sync_changes`, więc drugi klient dostaje każdą zmianę przez
  `GET /api/sync/pull`. `exercise_user_stats` nie jest synchronizowane: aplikacja liczy własne.
- **Transakcje:** każdy zapis REST działa w jednej transakcji z blokadą wiersza użytkownika, jak
  operacja pusha; błąd wycofuje całą zmianę.

## Czego testy e2e nie pokrywają

- Sprawdzenia po stronie klienta przed zakończeniem (`gw.all_sets`, `gw.app_all_sets`,
  `gg:external = "device"`): działa w przeglądarce albo na telefonie, a API przyjmuje pusty
  trening; kolekcja to sprawdza.
- Okna porzuconego treningu: potrzebuje dwóch godzin na prawdziwym zegarze; na serwerze to
  zwykłe zakończenie.
- `GET /api/workouts/{id}/next-from-plan` i `DELETE /api/workouts/active` nie są narysowane:
  żaden klient ich nie woła. Kolekcja testuje je bez id z diagramu (foldery „PWA: trening z
  planu” i „PWA: powrót do trwającego treningu”).
- Działania bez sieci i mechaniki pusha (powtórki, nadpisane zmiany): [proces
  synchronizacji](../sync/process.md).

## Otwarte pytania

- Zmiana daty zakończonego treningu nie przelicza jego statystyk: `lastWeight`,
  `lastWorkoutDate` i `maxWeightDate` są nieaktualne do następnego przeliczenia (widziane na
  stacku e2e). Czy zmiana daty powinna przeliczać?
- Czy serwer powinien odmawiać zakończenia pustego treningu, tak jak oba klienty?

## ADR-y

[005](../../adr/005-stats-rebuild.md) (pełne przeliczanie statystyk),
[006](../../adr/006-two-clients-one-backend.md) (dwa klienty, jeden backend),
[010](../../adr/010-business-processes-bpmn-and-postman.md) (ten folder).
