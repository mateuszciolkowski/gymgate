# Workout API Documentation

Base URL: `/api/workouts`

## Workout Endpoints

### 1. Create New Workout (Start Training)

**POST** `/api/workouts`

**Request Body:**

```json
{
  "workoutDate": "2025-12-30T10:00:00Z", // optional, default: now
  "workoutName": "Trening PUSH", // optional
  "gymName": "Gold's Gym", // optional
  "gymId": "uuid", // optional: a visible gym is linked and its name stored in gymName (ADR 018)
  "location": "Warszawa", // optional
  "workoutNotes": "Dobra forma dzisiaj", // optional
  "workoutPlanId": "uuid", // optional, UUID widocznego planu (mine/builtin/community public)
  "workoutPlanVersion": 2, // optional, positive int; with workoutPlanId the server fills the plan's currentVersion when omitted and caps a higher value at it (ADR 046); the id of a built-in `- vN` plan merged by #338 links to the merged plan and its version N
  "outsideGoal": true, // optional (ADR 125); since ADR 130 it changes nothing, every workout counts; omitted = the plan's value, false without a plan
  "clientId": "temp_workout_1700000000000", // optional, max 64 chars — see "Idempotency (clientId)" below
  "startedAt": "2025-12-30T10:00:00Z" // optional: real start of a workout begun offline, stored as createdAt; a future time becomes now, one older than a year (366 days) is ignored
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "workoutDate": "2025-12-30T10:00:00Z",
    "status": "DRAFT",
    "workoutName": "Trening PUSH",
    "gymName": "Gold's Gym",
    "gymId": "uuid",
    "location": "Warszawa",
    "workoutNotes": "Dobra forma dzisiaj",
    "items": [],
    "createdAt": "2025-12-30T10:00:00Z",
    "updatedAt": "2025-12-30T10:00:00Z"
  }
}
```

`lastNote` can be `null` when the latest completed workout item for this exercise had no note.

**`workoutPlanId` validation:** the server checks whether the plan is visible to the caller (owner, built-in, or another user's `isPublic=true`). If not visible → `404` (`Nie znaleziono planu`). This prevents attaching a workout to another user's private plan.

### 2. Get User Workouts

**GET** `/api/workouts?status=DRAFT&limit=10&offset=0`

**Query Parameters:**

- `status` (optional): `DRAFT` or `COMPLETED`
- `limit` (optional): number of workouts to return
- `offset` (optional): pagination offset

**Response:**

```json
{
  "success": true,
  "data": [...],
  "count": 10
}
```

Each stats entry may include `lastNote: null` if no note was saved on the latest completed workout item.

### 3. Get Workout by ID

**GET** `/api/workouts/:id`

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "workoutDate": "2025-12-30T10:00:00Z",
    "status": "DRAFT",
    "items": [
      {
        "id": "uuid",
        "exerciseId": "uuid",
        "orderInWorkout": 1,
        "notes": "Long warm-up",
        "previousNote": "Stick with slow negatives",
        "exercise": {
          "id": "uuid",
          "name": "Wyciskanie sztangi",
          "muscleGroups": ["CHEST"],
          "photos": [...]
        },
        "sets": [
          {
            "id": "uuid",
            "setNumber": 1,
            "weight": 80.5,
            "repetitions": 10
          }
        ]
      }
    ]
  }
}
```

### 4. Update Workout

**PATCH** `/api/workouts/:id`

**Request Body:**

```json
{
  "status": "COMPLETED", // DRAFT or COMPLETED
  "workoutName": "Updated name",
  "workoutNotes": "New notes",
  "outsideGoal": false, // optional (ADR 125): omitted = unchanged
  "workoutDate": "2026-03-01" // full ISO timestamp OR date-only YYYY-MM-DD (stored as midnight UTC)
}
```

`startedAt` (optional, ISO) corrects the start: stored as `createdAt`, a future time becomes now.

`workoutDate` accepts both forms on PATCH (the PWA edit modal sends a date-only value). `POST /api/workouts` still requires the full timestamp.

**Note:** When status is changed to `COMPLETED`, the system automatically:

- Updates `ExerciseUserStats` for all exercises
- Identifies new personal records
- Updates last workout data

Changing `COMPLETED` back to `DRAFT` ("Wróć do treningu", ADR 089) recounts the stats without this workout and makes it the active one.

### 5. Delete Workout

**DELETE** `/api/workouts/:id`

**Behavior:**

- Removes the workout record.
- Removes all workout items assigned to that workout.
- Removes all sets assigned to those workout items.
- Cleanup is executed in one backend transaction, so app state stays consistent.
- If deleted workout had status `COMPLETED`, `ExerciseUserStats` are recalculated for affected exercises:
  - records are recomputed from remaining completed workouts,
  - and stats row is removed when no completed workouts remain for that exercise.

## Exercise Management in Workout

### 6. Add Exercise to Workout

**POST** `/api/workouts/:workoutId/exercises`

**Request Body:**

```json
{
  "exerciseId": "uuid",
  "orderInWorkout": 1, // optional, auto-increments
  "notes": "Optional notes", // optional
  "clientId": "temp_item_1700000000000", // optional, max 64 chars — see "Idempotency (clientId)" below
  "gymMachineId": "uuid", // optional, uuid or null: the user's own gym machine (#304); another user's or a missing one is stored as null
  "usualRatio": true, // optional boolean, default false (#304)
  "supersetGroup": "uuid" // optional, 1-64 chars or null: superset pair id (#341); both exercises of a pair share it
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "workoutId": "uuid",
    "exerciseId": "uuid",
    "orderInWorkout": 1,
    "notes": "Optional notes",
    "previousNote": "Note from the last completed workout with this exercise",
    "gymMachineId": "uuid",
    "usualRatio": true,
    "supersetGroup": null,
    "exercise": {...},
    "sets": []
  }
}
```

**Note:** No default set is created server-side. The frontend displays a draft set pre-filled with `ExerciseUserStats.lastWeight/lastReps` that is only persisted when the user confirms it.

**One-time previous note behavior:**

- `previousNote` comes from the latest saved note for this exercise (also from draft workouts).
- It is assigned when the exercise is added to a workout and consumed immediately (one-time use).
- After consumption it will not appear on further occurrences unless a new note is saved later for this exercise.

### 7. Update Workout Item

**PATCH** `/api/workouts/items/:itemId`

**Request Body:**

```json
{
  "orderInWorkout": 2,
  "notes": "Updated notes",
  "gymMachineId": null, // optional, as in Add Exercise
  "usualRatio": false, // optional
  "supersetGroup": null // optional, null unlinks the superset (#341)
}
```

Every field is optional; a field not sent is left unchanged. The response is the item with `gymMachineId`, `usualRatio` and `supersetGroup`.

### 8. Delete Exercise from Workout

**DELETE** `/api/workouts/items/:itemId`

## Set Management

### 9. Add Set to Exercise

**POST** `/api/workouts/items/:itemId/sets`

**Request Body:**

```json
{
  "weight": 80.5,
  "repetitions": 10,
  "durationSeconds": 45, // optional: a timed set (ADR 128); repetitions are then stored as 0
  "setNumber": 2, // optional, auto-increments
  "clientId": "temp_set_1700000000000" // optional, max 64 chars — see "Idempotency (clientId)" below
}
```

### 10. Update Set

**PATCH** `/api/workouts/sets/:setId`

**Request Body:**

```json
{
  "weight": 85.0,
  "repetitions": 8
}
```

**Validation rules:**

- `weight` (optional): number `>= 0`
- `repetitions` (optional): positive integer; `0` only together with `durationSeconds`
- `durationSeconds` (optional): 1–86400, makes the set a timed one (`repetitions` 0, ADR 128). `repetitions` sent without it turn a timed set into a set of repetitions
- `warmUp` (optional): boolean, a warm-up set left out of records, volume and set counts (ADR 154); default `false`, omitted in `PATCH` = unchanged
- `repsInReserve` (optional): 0 to 4 repetitions left in reserve (ADR 157), 4 = four or more; `null` takes it back, omitted = unchanged

**Errors:** `404` when the set does not exist; `403` when it belongs to another user. Permissions are checked before any write, so a foreign set is never touched (its `updatedAt` is not bumped).

### 11. Delete Set

**DELETE** `/api/workouts/sets/:setId`

## Workout Plan Integration

When a workout was created with `workoutPlanId`, the frontend can fetch suggestions for the next exercises and mark specific plan exercises as "skipped".

### 12. Get Next Exercise From Plan

**GET** `/api/workouts/:id/next-from-plan`

Returns the first uncompleted exercise from the plan sorted by `orderInPlan`, excluding:
- exercises already added to the workout (`workout.items`),
- exercises in `workout.skippedPlanExerciseIds`.

**Response (200):**

```json
{
  "success": true,
  "data": {
    "planAttached": true,
    "finished": false,
    "remaining": 3,
    "next": {
      "exerciseId": "uuid",
      "exerciseName": "Overhead Press (OHP)",
      "orderInPlan": 2
    }
  }
}
```

- `planAttached: false` — workout is not linked to a plan; `next: null`, `remaining: 0`, `finished: false`.
- `finished: true` — all exercises from the plan have been added or skipped; `next: null`.
- `remaining` — number of remaining exercises from the plan (not added and not skipped).

**Errors:** `403` (another user's workout), `404` (workout does not exist).

### 13. Skip Plan Exercise

**POST** `/api/workouts/:id/skip-plan-exercise`

**Request Body:**

```json
{
  "exerciseId": "uuid"
}
```

Adds `exerciseId` to `workout.skippedPlanExerciseIds`. Idempotent — subsequent calls with the same `exerciseId` do not change state. The exercise need not be in the plan any more (the plan may have changed or been deleted since the start); one the user cannot see gives 404.

**Response (200):**

```json
{
  "success": true,
  "data": {
    "workoutId": "uuid",
    "skippedPlanExerciseIds": ["uuid-1", "uuid-2"]
  }
}
```

**Errors:**
- `400` — exercise does not belong to this workout's plan or workout has no plan
- `403` — cudzy workout
- `404` — workout nie istnieje

## Statistics Endpoints

**Record definition in whole app:** personal record is always the **highest lifted weight** (`maxWeight`). Repetitions (`maxWeightReps`) are additional context for that top weight, not the primary ranking metric.

### 12. Get Stats Overview (global metrics)

**GET** `/api/workouts/stats/overview`

**Response:**

```json
{
  "success": true,
  "data": {
    "workoutsLastMonth": 8,
    "workoutsLastYear": 73,
    "totalSets": 1240,
    "totalVolume": 182430.5
  }
}
```

All values are calculated only from workouts with status `COMPLETED`.

### 13. Get Exercise Progression Timeline

**GET** `/api/workouts/stats/progression/:exerciseId?metric=maxSetWeight&from=2025-01-01T00:00:00.000Z&to=2026-01-01T00:00:00.000Z`

**Query Parameters:**

- `metric` (optional): `maxSetWeight` (default) or `volume`
- `from` (optional): ISO datetime lower bound
- `to` (optional): ISO datetime upper bound

`repetitionsAtMaxSet` (and `maxWeightReps` in stats) come from the first set with the max weight in a workout, ordered by `setNumber`, then `createdAt`, then `id`; ties on weight are therefore deterministic. Timed sets (ADR 128) are left out here and add no weight to the stats; their workouts still count in `totalWorkouts` and `lastWorkoutDate`.

**Response:**

```json
{
  "success": true,
  "data": {
    "exerciseId": "uuid",
    "metric": "maxSetWeight",
    "points": [
      {
        "workoutId": "uuid",
        "workoutDate": "2025-12-30T10:00:00Z",
        "maxSetWeight": 95,
        "repetitionsAtMaxSet": 6,
        "volume": 3120,
        "value": 95
      }
    ]
  }
}
```

### 14. Get Exercise Stats (Personal Records + Last Workout)

**GET** `/api/workouts/stats/exercise/:exerciseId`

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "exerciseId": "uuid",
    "maxWeight": 100.0,
    "maxWeightReps": 5,
    "maxWeightDate": "2025-12-20T10:00:00Z",
    "lastWeight": 95.0,
    "lastReps": 8,
    "lastWorkoutDate": "2025-12-28T10:00:00Z",
    "totalWorkouts": 15,
    "lastNote": "Focus on slower bar descent"
  }
}
```

**Or if first time:**

```json
{
  "success": true,
  "data": null,
  "message": "This is your first time performing this exercise"
}
```

### 15. Get All User Stats

**GET** `/api/workouts/stats/all`

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "userId": "uuid",
      "exerciseId": "uuid",
      "exercise": {
        "id": "uuid",
        "name": "Wyciskanie sztangi",
        "muscleGroups": ["CHEST"]
      },
      "maxWeight": 100.0,
      "maxWeightReps": 5,
      "maxWeightDate": "2025-12-20T10:00:00Z",
      "lastWeight": 95.0,
      "lastReps": 8,
      "lastWorkoutDate": "2025-12-28T10:00:00Z",
      "totalWorkouts": 15,
      "lastNote": "Focus on slower bar descent"
    }
  ],
  "count": 25
}
```

## Typical Workout Flow

1. **Start workout:** `POST /api/workouts` → Returns workout with status `DRAFT`
2. **Add exercises:** `POST /api/workouts/:id/exercises` (multiple times)
3. **Add sets:** `POST /api/workouts/items/:itemId/sets` (multiple times per exercise)
4. **Optional notes updates:**
   - workout notes: `PATCH /api/workouts/:id` with `{"workoutNotes": "..."}`
   - exercise-in-workout notes: `PATCH /api/workouts/items/:itemId` with `{"notes": "..."}`
5. **Update sets:** `PATCH /api/workouts/sets/:setId` (if needed)
6. **Complete workout:** `PATCH /api/workouts/:id` with `{"status": "COMPLETED"}`
   - System automatically updates stats and records
7. **Delete workout (optional path):** `DELETE /api/workouts/:id`
   - System also removes nested workout items and sets.
   - Deleting a workout that is not `COMPLETED`, or one exercise of it, puts the exercise's `previousNote` back as its carry-over note (a newer one wins).

## Idempotency (clientId)

Three "create" endpoints accept an optional `clientId` (string, max 64 chars) so that a retry after a timeout / lost response does not create a duplicate record:

- `POST /api/workouts` — dedupe scope: `(userId, clientId)`
- `POST /api/workouts/:workoutId/exercises` — dedupe scope: `(workoutId, clientId)`
- `POST /api/workouts/items/:itemId/sets` — dedupe scope: `(itemId, clientId)`

**Behavior:** if a record with the same `clientId` in the same scope already exists, the endpoint returns that existing record (same status code and shape as a normal create) instead of creating a new one. If two retries race concurrently, the database unique constraint on `(scope, clientId)` rejects the second insert and the server re-reads and returns the record the first one created — the caller never sees a duplicate or an error caused by the race.

`clientId` is optional. Omitting it (e.g. calls that don't originate from the offline-sync queue) falls back to the previous create-always behavior — for workout creation this is still protected by the separate active-workout guard (a DRAFT workout is reused per user regardless of `clientId`).

The frontend offline-sync queue (`syncManager.ts`) generates the id used here from the same temporary id (`temp_workout_*` / `temp_item_*` / `temp_set_*`) it already uses locally for optimistic UI updates, so no extra id needs to be tracked client-side.

## Changes that waited on the device (changeAgeMs)

Every write of a workout, its exercises and its sets takes an optional `changeAgeMs`: how many milliseconds ago the change was made (ADR 181). The PWA sends it from its queue for changes older than 10 seconds.

- The change counts as made at "server time minus age", and that time is stored as `updatedAt` (it never moves back).
- When the record was changed more than 2 minutes after that, the newer version stays and is returned with `200`. Exception: finishing a workout always finishes it, only the other fields are ignored.
- Omitted = a change from now.

## Write guarantees

- Every write endpoint runs in **one transaction holding the user-row lock** (the same unit of work as a sync push operation). A failure rolls the whole change back, including the stats rebuild, pending notes and the active-workout pointer; concurrent writes of one account are serialized.
- The request body is the **parsed** Zod result: unknown keys are dropped.
- Numeric limits (same as sync push): `weight` 0–9999.99, `repetitions` 1–10000 (0 only in a timed set, whose `durationSeconds` is 1–86400), `durationSeconds` of a workout, `orderInWorkout` and `setNumber` within INT4. Out of range → `400`.
- Database errors caused by the request map to 4xx: missing record `404`, missing related record (e.g. unknown `exerciseId`) `400`, unique conflict `409`.
- Completing a workout clears the active-workout pointer only if it points at that workout; editing an already completed workout never touches it.

## Error Responses

```json
{
  "success": false,
  "error": "Error message"
}
```

Status codes:

- `400` - Validation error
- `403` - Permission denied
- `404` - Resource not found
- `500` - Server error
