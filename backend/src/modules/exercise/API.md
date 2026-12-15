# Exercise Endpoints

## GET /api/exercises

**Query Parameters:**
```typescript
{
  muscleGroup?: MuscleGroup  // CHEST, BACK, SHOULDERS, BICEPS, TRICEPS, FOREARMS, ABS, OBLIQUES, LOWER_BACK, QUADS, HAMSTRINGS, GLUTES, CALVES, ADDUCTORS, HIP_FLEXORS, TRAPS, LATS, MIDDLE_BACK, NECK, FULL_BODY
  name?: string
  creatorUserId?: string
}
```

**Response:**
```typescript
{
  success: boolean
  data: Exercise[]
  count: number
}
```

---

## GET /api/exercises/:id

**URL Parameters:**
```typescript
{
  id: string  // UUID
}
```

**Response:**
```typescript
{
  success: boolean
  data: Exercise
}
```

---

**404** also when the exercise belongs to another user (private exercises are visible only to their creator; global ones to everyone; an admin sees all).

## POST /api/exercises

**Body:**
```typescript
{
  name: string                    // min 1, max 200
  muscleGroups: MuscleGroup[]    // min 1 element
  primaryMuscleGroups?: MuscleGroup[]  // subset of muscleGroups; default: the first group (ADR 017)
  description?: string
  photos?: Array<{
    photoStage: PhotoStage       // START, MIDDLE, END
    photoUrl: string
  }>
  isGlobal?: boolean             // admin only – sets creatorUserId: null
}
```

**Response:**
```typescript
{
  success: boolean
  data: Exercise
}
```

**Errors:**
| Code | Situation |
|------|-----------|
| 403  | `isGlobal: true` sent by non-admin user |

---

## PATCH /api/exercises/:id

**URL Parameters:**
```typescript
{
  id: string  // UUID
}
```

**Body:**
```typescript
{
  name?: string                   // min 1, max 200
  muscleGroups?: MuscleGroup[]   // min 1 element
  primaryMuscleGroups?: MuscleGroup[]  // subset; without it a new muscleGroups keeps the primary groups still listed, else the first
  description?: string
}
```

**Response:**
```typescript
{
  success: boolean
  data: Exercise
}
```

**Errors:**
| Code | Situation |
|------|-----------|
| 403  | exercise belongs to another user |
| 404  | exercise not found |

---

## DELETE /api/exercises/:id

**URL Parameters:**
```typescript
{
  id: string  // UUID
}
```

**Response:**
```
204 No Content
```

**Errors:**
| Code | Situation |
|------|-----------|
| 403  | exercise belongs to another user |
| 409  | another user's workouts or plans use the exercise (deleting it would cascade into their data) |
| 404  | exercise not found |

---

## Exercise Type

```typescript
{
  id: string
  name: string
  muscleGroups: MuscleGroup[]
  primaryMuscleGroups: MuscleGroup[]   // primary groups; the rest of muscleGroups are secondary
  description: string | null
  creatorUserId: string
  createdAt: string
  updatedAt: string
  photos: ExercisePhoto[] // ordered by photoStage: START, MIDDLE, END
  creator: {            // null for global exercises; never contains the password hash (B2 fix)
    id: string
    firstName: string
    lastName: string
  } | null              // no email: it was removed from the response (no client read it)
}
```

## ExercisePhoto Type

```typescript
{
  id: string
  exerciseId: string
  photoStage: PhotoStage
  photoUrl: string
  createdAt: string
}
```
