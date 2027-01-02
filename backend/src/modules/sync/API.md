# Sync module

`push` and `pull` are for the mobile app; the PWA uses only `workouts` here and the old endpoints elsewhere. All responses use `{ success, data }` / `{ success: false, error }`.

## POST /api/sync/push

Auth: Bearer JWT. Limits: 100 operations per request, 60 requests/min per user (429).

Request: `{ deviceId: string, ops: Op[] }`. Each op is flat: `{ opId, type, at, ...fields }` (`at` = ISO time of the change on the device; the server clamps future values to its own time).

Types and fields (see `sync.schema.ts`): `workout.create` (`id, workoutDate, workoutName?, gymName?, gymId?, workoutPlanId?, workoutPlanVersion?, outsideGoal?, startedAt`; `outsideGoal` (ADR 125) omitted by older builds = the plan's value, false without a plan; with a plan the server stores `workoutPlanVersion` (capped at the plan's `currentVersion`) or else the plan's `currentVersion`, ADR 046; a plan deleted meanwhile gives a workout without a plan, another user's private plan `not_found`; the id of a built-in `- vN` plan merged by #338 links to the merged plan and its version N), `workout.update` (also `outsideGoal?` and `startedAt?`, a corrected start stored as `createdAt`, never in the future), `workout.complete`, `workout.reopen` (`id`; a finished workout is in progress again, ADR 089), `workout.delete`, `workout.skipPlanExercise`, `item.add|update|delete` (`item.add`/`item.update` take optional `gymMachineId` (uuid or null) and `usualRatio` (boolean), #304, and `supersetGroup` (1–64 chars or null), #341; `item.update` changes only the fields it carries, `notes` included), `set.add|update|delete` (`set.add`/`set.update` take optional `durationSeconds`, 1–86400, which makes the set a timed one and its `repetitions` 0, ADR 128, `warmUp` boolean, ADR 154, and `repsInReserve`, 0 to 4 or null, ADR 157), `exercise.create|update|delete` (create/update take optional `muscles`, `primaryMuscles`, `equipment`, ADR 029, and `compound`, ADR 030), `plan.create|update|delete|duplicate|favorite|unfavorite` and `plan.newVersion` (`id`; starts version `currentVersion`+1, same permission as `plan.update`, never `superseded`; ADR 046) (create/update take optional `alternatives`, `supersetGroups`, `audience` (ADR 060) and the day fields `programId`, `programName`, `dayName`, `dayOrder` (ADR 065) and `dayOptional` (ADR 070), and `outsideGoal` (ADR 125, written to every day of the plan), as `POST/PUT /api/plans`; `plan.duplicate` also takes `programId`, `programName` and `outsideGoal`), `gym.create|update|delete`, `gymMachine.create` (`id, gymId, name`), `gymMachine.update` (`id, name`), `gymMachine.delete` (`id`) (#304; name trimmed, 1–40 chars; only the user's own machines, another user's is `not_found`), `profile.setDefaultGym` (`id` = the account, `gymId` or null), `profile.setActivePlan` (`id` = the account, `planKey` 1–64 characters or null, ADR 067), `profile.setWeeklyGoals` (`id` = the account, `weeklyGoals` = `[{ week, goal }]`, the whole list, merged by week on the server, ADR 026), `profile.setBodyWeight` (`id` = the account, `date` = `YYYY-MM-DD`, `kg` 20–400 in 0.1 steps or null to remove that day; merged into `bodyWeights` by day, ADR 038), `profile.setExerciseTimed` (`id` = the account, `exerciseId`, `timed` boolean; merged into `timedExercises` by exercise, ADR 128), `profile.setHintSettings` (`id` = the account, `hintSettings` = only the changed settings of the weight hints; null or `muted: false` takes an exercise's own choice away; merged, ADR 149), `profile.setTrainingSettings` (`id` = the account, `trainingSettings` = only the changed training settings, merged key by key, ADR 173).

`gymId` in `workout.create|update` links a gym the user can see; another one is dropped and the workout is still applied (ADR 018).

`gymMachineId` in `item.add|update` links the user's own machine; another user's or a missing one is stored as null and the item is still applied (same as REST).

Response `data`: `{ serverTime, results: [{ opId, status, code?, error?, current? }] }`.

| status | meaning |
|---|---|
| `applied` | executed |
| `duplicate` | replay of an operation already applied (stored result) |
| `superseded` | a newer change exists on the server (`at` < record `updatedAt`), or a coach sent the plan after `at` (ADR 074: `plan.update`, `plan.newVersion`, `plan.delete`, `profile.setActivePlan`; a `plan.create` or `plan.duplicate` of a new day of that plan is `rejected` with `conflict` instead), or `profile.setActivePlan` names a plan that no longer exists; `current` = server row |
| `rejected` | permanent: `code` = validation / not_found / forbidden / conflict / bad_request / stale_start / unknown_type; `error` = service message; `current` = server row or null |

Integer fields are bounded: `repetitions` 1–10000 (0 only with `durationSeconds`); `setNumber`, `orderInWorkout`, `durationSeconds` fit Postgres INT4. An out-of-range value (or other invalid data the database refuses) rejects that single operation (`validation` / `bad_request`) instead of failing the whole request with 500.

Rules: operations run in order, each in its own transaction starting with `SELECT ... FOR UPDATE` on the user row; one rejection never aborts the rest. A rejected/superseded result is stored too, so a replay returns it unchanged. Newer change wins; equal timestamps apply; write sets `updatedAt = at`. `workout.create` always creates a workout (never returns the existing active one); the later `startedAt` becomes the active workout, the other stays DRAFT. `startedAt` older than a year is rejected. Deleting or unfavoriting a missing record succeeds.

## POST /api/sync/workouts

The PWA's refresh (ADR 150). Auth: Bearer JWT, shares the limit of `pull`. Request `{ known: { [workoutId]: serverVersion } }`. Response `data`: `{ ids, changed }`: ids of all the user's workouts, newest first, and in full (as in `GET /api/workouts`, plus `serverVersion`) only those missing from `known` or with another version. A workout missing from `ids` is gone.

## GET /api/sync/pull

Auth: Bearer JWT. Limit: 60 requests/min per user. Query: `cursor` XOR `snapshotToken` (both -> 400; invalid value -> 400 `Nieprawidłowy kursor` / `Nieprawidłowy token pobierania`).

Response `data` (same shape for every mode):

```json
{
  "cursor": "v1.<txid>.<seq>.<issuedAtMs>",
  "hasMore": false,
  "resyncRequired": false,
  "snapshotToken": null,
  "upserts": { "workouts": [], "workoutItems": [], "workoutSets": [], "exercises": [], "plans": [], "pendingNotes": [], "gyms": [], "gymMachines": [], "profile": null },
  "deletes": [{ "entity": "workout", "id": "..." }],
  "serverTime": "2026-11-15T10:00:00.000Z"
}
```

`snapshotToken` is present only on snapshot pages. `cursor` is opaque.

**Merged exercises** (ADR 123): an operation that names an exercise an admin merged into another one is applied to that other one; `exercise.update` of it answers `superseded` and `exercise.delete` `applied`. In the pull the moved rows come before the delete of the exercise.

**Snapshot** (no params): page 1 = all visible exercises, all visible gyms, the user's own gym machines, plans (with `items` and `isFavorite`), pending notes, `profile` and the first 200 workouts (ordered by id) with their items and sets; `snapshotToken` (non-null while more workouts remain) requests the next page, which carries only workouts/items/sets. `cursor` is taken BEFORE anything is read and is identical on all pages; the client stores it only after the last page (`hasMore: false`). Writes that land while paging are delivered by the first incremental pull.

**Incremental** (`cursor`): at most 500 changes. The journal (`sync_changes`, filled by DB triggers) only says which record changed; for each changed record the server returns its CURRENT state as seen by the requester: visible -> `upserts` (full flat row), otherwise -> `deletes`. Visibility: own workouts (items, sets); global + own exercises; global + own gyms; own gym machines; own, built-in and public plans; pending notes of the user; `profile` is the user's own row. A public plan made private, or deleted, therefore arrives as a delete for everyone else. Children removed by a parent's cascade (items and sets of a deleted workout) are not guaranteed to get their own delete: the client applies the cascade for the parent delete (workout -> items -> sets; exercise -> its workout items with sets, plan items, pending note; plan -> plan items, and `workoutPlanId` of workouts becomes null, which arrives as a workout upsert). Plan items removed by an exercise delete arrive as a plan upsert with the shorter `items` list.

Cursor safety: a cursor is `(txid, seq)`; only journal rows from transactions older than the xmin of the statement's PostgreSQL snapshot (`pg_snapshot_xmin(pg_current_snapshot())`) are returned, so a transaction that is still open is never skipped: its rows are returned by a later pull once it commits. With no further pages the cursor jumps to `xmin:0`.

`resyncRequired: true` (with `cursor: null`, empty upserts/deletes): the cursor was issued more than 90 days ago (journal and processed operations are purged after 90 days at server start and daily). The client must start a new snapshot and keep its outbox.

Row shapes (all dates ISO strings, `weight` a decimal string):

| entity | fields |
|---|---|
| workout | id, userId, workoutDate, status, workoutName, gymName, gymId, location, workoutNotes, durationSeconds, workoutPlanId, workoutPlanVersion, outsideGoal (ADR 125), skippedPlanExerciseIds, createdAt, updatedAt |
| workoutItem | id, workoutId, exerciseId, orderInWorkout, notes, previousNote, gymMachineId, usualRatio, supersetGroup, createdAt, updatedAt |
| workoutSet | id, itemId, setNumber, weight, repetitions, durationSeconds (null = repetitions, ADR 128), warmUp (ADR 154), repsInReserve (0 to 4 or null, ADR 157), createdAt, updatedAt |
| exercise | id, name, muscleGroups, primaryMuscleGroups, muscles, primaryMuscles, equipment, familyId, compound, timed (ADR 128), description, creatorUserId, createdAt, updatedAt, photos `[{ id, photoStage, photoUrl }]` |
| plan | id, name, shortName, creatorUserId, isPublic, currentVersion, audience (ADR 058; `MALE`/`FEMALE`/`UNISEX`/null), programId, programName, dayName, dayOrder (ADR 065; null on a one-day plan), dayOptional (ADR 070), outsideGoal (ADR 125), isFavorite, createdAt, updatedAt, items `[{ id, exerciseId, orderInPlan, alternativeExerciseIds, supersetGroup }]` |
| pendingNote | exerciseId (the id of the note), note, updatedAt |
| profile | id, email, firstName, lastName, phone, isAdmin, activeWorkoutId, defaultGymId, weeklyGoals, bodyWeights, timedExercises (`{ [exerciseId]: boolean }` or null, ADR 128), hintSettings (ADR 149), trainingSettings (ADR 173), coachTips (ADR 177, read only), activePlanKey (never the password) |
| gym | id, name, street, city, latitude, longitude, website, creatorUserId, createdAt, updatedAt |
| gymMachine | id, gymId, name, ordinary, station, exerciseIds, thumb, createdAt, updatedAt; rows with `ordinary` only with `?ordinaryMachines=1` (ADR 165) |

`deletes[].entity` is one of workout, workoutItem, workoutSet, exercise, plan, pendingNote, gym, gymMachine (id = exercise id for pendingNote).
