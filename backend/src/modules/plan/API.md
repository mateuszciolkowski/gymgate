# Workout Plan Endpoints

All endpoints require the `Authorization: Bearer <JWT>` header or a valid `token` cookie (see `auth/API.md`).

**Built-in** plans have `creatorUserId = null`. User plans have `creatorUserId = <userId>`.
Convention: exercises with `creatorUserId IN (null, "1")` are treated as global — they can be part of a public plan.

---

## GET /api/plans

List plans filtered by tab.

**Query Parameters:**
```typescript
{
  tab?: "mine" | "builtin" | "community"   // default "mine"
}
```

Filters:
- `mine` — plans where `creatorUserId === <userId>`
- `builtin` — plans with `creatorUserId === null`
- `community` — public plans of other users (`isPublic=true AND creatorUserId != <userId>`)

**Response:**
```typescript
{
  success: true
  data: WorkoutPlan[]
  count: number
}

interface WorkoutPlan {
  id: string
  name: string
  creatorUserId: string | null
  isPublic: boolean
  audience: "MALE" | "FEMALE" | "UNISEX" | null  // built-in plans only (#402, ADR 058); null = UNISEX; set in the plan form by whoever edits the plan, kept by a copy (ADR 060)
  programId: string | null    // plan with days (ADR 065): rows sharing it are the days of one plan; null = one-day plan
  programName: string | null  // the plan's name when it has days
  dayName: string | null      // the day's own name ("Trening A", "Nogi")
  dayOrder: number | null     // 0-based order of the day in its plan
  dayOptional: boolean        // an extra day (ADR 070): outside the rotation, never recommended
  outsideGoal: boolean        // ADR 125; since ADR 130 it changes nothing; the same on every day of a plan with days
  items: WorkoutPlanItem[]   // sorted by orderInPlan asc
  createdAt: string
  updatedAt: string
}

interface WorkoutPlanItem {
  id: string
  planId: string
  exerciseId: string
  orderInPlan: number
  alternativeExerciseIds: string[]  // up to 2 exercises to do instead (#295); ids of deleted exercises may stay, clients skip them
  supersetGroup: string | null      // superset (#341): the two exercises of a pair share this id
  exercise: Exercise         // full object from exercise/API.md
}
```

---

## GET /api/plans/:id

Plan details. Accessible to the owner, for built-in plans, and for public plans of other users.

**Response:** `{ success: true, data: WorkoutPlan }`

**Errors:** `404` when the plan does not exist or is not visible to the user.

---

## POST /api/plans

Creates a plan belonging to the current user.

**Body:**
```typescript
{
  name: string              // 3-100 characters, unique name per user
  exerciseIds: string[]     // 1-50 UUIDs, no duplicates
  alternatives?: Record<string, string[]>  // plan exerciseId -> up to 2 other exercise ids (#295)
  supersetGroups?: Record<string, string>  // plan exerciseId -> group id (1-64 chars); each group holds exactly 2 exercises (#341)
  isPublic?: boolean        // default false
  audience?: "MALE" | "FEMALE" | "UNISEX"  // "Dla kogo" (ADR 060); omitted = null (reads as UNISEX)
  programId?: string | null     // ADR 065: day fields, all optional (see WorkoutPlan)
  programName?: string | null   // 1-60 chars
  dayName?: string | null       // 1-40 chars
  dayOrder?: number | null      // 0-50
  dayOptional?: boolean         // an extra day (ADR 070); omitted keeps the stored value (false on create)
  outsideGoal?: boolean         // ADR 125; omitted = false; a day joining a plan with days always takes the plan's value
}
```

**Response (201):** `{ success: true, data: WorkoutPlan }`

**Errors:**
- `409` — `Plan o tej nazwie już istnieje` (duplicate name; resilient to race conditions: server catches unique violation from DB)
- `400` — `Nie znaleziono ćwiczeń: <id>, ...` (at least one exercise or alternative does not exist)
- `400` — `Ćwiczenie nie może być swoją alternatywą` / `Alternatywa dotyczy ćwiczenia spoza planu` / more than 2 alternatives
- `400` — `Superseria dotyczy ćwiczenia spoza planu` / `Superseria łączy dokładnie dwa ćwiczenia` (#341)
- `400` — `Nie można udostępnić planu: zawiera prywatne ćwiczenia (<name>, ...)` (when `isPublic=true` with private exercises)

---

## PUT /api/plans/:id

Updates a plan. Owner only.

**Body:**
```typescript
{
  name?: string             // 3-100
  exerciseIds?: string[]    // if provided: replace-all, order = orderInPlan
  alternatives?: Record<string, string[]>  // omitted: exercises that stay keep their alternatives (older clients)
  supersetGroups?: Record<string, string>  // omitted: exercises that stay keep their group (older clients); {} unlinks all
  isPublic?: boolean
  audience?: "MALE" | "FEMALE" | "UNISEX"  // "Dla kogo" (ADR 060); omitted keeps the stored value (older app builds)
  programId?: string | null     // ADR 065: day fields; each omitted one keeps the stored value, null clears it
  programName?: string | null
  dayName?: string | null
  dayOrder?: number | null
  dayOptional?: boolean
  outsideGoal?: boolean         // ADR 125; written to every day of the plan; workouts already started keep theirs
  expectedUpdatedAt?: string    // ADR 182: `updatedAt` the edit started from; another one now is a 409. Omitted: not checked
}
```

**Response:** `{ success: true, data: WorkoutPlan }`. A `PUT` never creates a version; it corrects the current one.

**Errors:** `403` (not owner), `404` (not found), `400` (exercise validation / public), `409` (duplicate name, or the plan changed since `expectedUpdatedAt`).

---

## DELETE /api/plans/:id

Deletes a plan (cascades `WorkoutPlanItem`). Related `Workout.workoutPlanId` is set to null (`SET NULL`).

**Response (204):** no body.

**Errors:** `403` (not owner), `404` (not found).

---

## POST /api/plans/:id/duplicate

Creates a private copy of a visible plan (built-in, own, or another user's public).
Copy name: `<original> (kopia)` or `<original> (kopia N)` on conflict.

**Body (optional, #402):** `{ name?: string, programId?: string, programName?: string | null, outsideGoal?: boolean }` — `name` 3-100 chars, trimmed; the copy gets this name ("Dodaj do moich planów" from a built-in plan, ADR 058, ADR 065). A plan with days is copied day by day: the client sends one request per day with the same new `programId` (a group key of 1-64 chars; clients send a UUID) and `programName`; each copy keeps its source's `dayName` and `dayOrder`. Without `programId` the copy has no day fields. `outsideGoal` (ADR 125) omitted: the source's value.

**Response (201):** `{ success: true, data: WorkoutPlan }` — `isPublic=false`, `creatorUserId=<userId>`.

**Errors:** `404` (source not visible), `400` (`name` too short/long), `409` (`name` already used by one of the user's plans).

---

## POST /api/plans/:id/favorite

Adds a plan to the current user's favorites. Idempotent — already-favorited plan is a no-op.
Accessible for: own plans, built-in plans (`creatorUserId=null`), visible public community plans.

**Response (200):** `{ success: true }`

**Errors:** `404` (plan not found or not accessible to the user).

---

## DELETE /api/plans/:id/favorite

Removes a plan from the current user's favorites. Idempotent — removing a non-favorited plan is a no-op.

**Response (204):** no body.

**Errors:** `404` (plan does not exist).

---

## GET /api/plans/:id/history

Versions of a plan, newest first, each with the caller's completed workouts done on it (ADR 046).
Accessible only to whoever can edit the plan: the author, or an admin for built-in plans.

A version is a snapshot of the plan. Create writes v1; a normal edit (`PUT`, `plan.update`) corrects the
snapshot of the current version and adds none; `POST /api/plans/:id/versions` adds the next one.
A plan without a row for its current version returns its present state as that version.
A workout belongs to its stored `workoutPlanVersion`; one without it (done before versions) belongs to the version
current at its `workoutDate` (`workoutPlanVersionOf`, `shared/parity/planWorkoutVersion.json`).

**Response (200):**

```typescript
{
  success: true,
  data: Array<{
    version: number;
    name: string;
    shortName: string | null;
    isPublic: boolean;
    exercises: { exerciseId: string; name: string }[]; // plan order; name copied at change time
    // ADR 069: the version's exercise lists over time, oldest first: the first entry is the list since the version
    // started, each next one the list after an edit that changed exercises (ids or order). Empty when never edited
    // since the log exists. At most 50 entries.
    edits: { at: string; exercises: { exerciseId: string; name: string }[] }[];
    createdAt: string;
    isCurrent: boolean; // true for `WorkoutPlan.currentVersion`
    workouts: { id: string; workoutDate: string; workoutName: string | null; setCount: number }[]; // newest first
  }>
}
```

**Errors:** `403` (caller can't edit the plan), `404` (plan does not exist).

---

## POST /api/plans/:id/versions

Starts the next version (ADR 046): raises `currentVersion` by one and writes the snapshot of the plan as it is now (the
exercises carry over and can be edited afterwards). Same permission as `PUT`: the author, or an admin for a built-in plan.
Older versions and their workouts stay as they were. No body.

**Response (201):** `{ success: true, data: WorkoutPlan }` (with the new `currentVersion`).

**Errors:** `403` (not owner), `404` (not found), `409` (the plan changed at the same moment elsewhere, try again).

---

## isFavorite flag

All `WorkoutPlan` objects returned by `GET /api/plans` and `GET /api/plans/:id` include:

```typescript
isFavorite: boolean  // true when the authenticated user has favorited this plan
```
