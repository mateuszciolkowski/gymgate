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
  supersetGroup: string | null      // superset (#341): the two neighbouring exercises of a pair share this id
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
}
```

**Response:** `{ success: true, data: WorkoutPlan }`

**Errors:** `403` (not owner), `404` (not found), `400` (exercise validation / public), `409` (duplicate name).

---

## DELETE /api/plans/:id

Deletes a plan (cascades `WorkoutPlanItem`). Related `Workout.workoutPlanId` is set to null (`SET NULL`).

**Response (204):** no body.

**Errors:** `403` (not owner), `404` (not found).

---

## POST /api/plans/:id/duplicate

Creates a private copy of a visible plan (built-in, own, or another user's public).
Copy name: `<original> (copy)` or `<original> (copy N)` on conflict.

**Response (201):** `{ success: true, data: WorkoutPlan }` — `isPublic=false`, `creatorUserId=<userId>`.

**Errors:** `404` (source not visible).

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

Read-only change history of a plan, newest version first.
Accessible only to whoever can edit the plan: the author, or an admin for built-in plans.

A version is a full snapshot written in the same transaction as plan create (v1) / update
(only when name, short name, visibility or the ordered exercise list actually changed).
Plans created before history existed get their pre-edit state stored as v1 on their first edit;
until then this endpoint returns the current state as a synthetic v1.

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
    createdAt: string;
  }>
}
```

**Errors:** `403` (caller can't edit the plan), `404` (plan does not exist).

---

## isFavorite flag

All `WorkoutPlan` objects returned by `GET /api/plans` and `GET /api/plans/:id` include:

```typescript
isFavorite: boolean  // true when the authenticated user has favorited this plan
```
