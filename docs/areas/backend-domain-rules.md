---
paths: [backend/src/**, backend/prisma/**]
owner: @mateuszciolkowski
---

# Backend: layering and domain rules

## How it works

Stack: Node.js 20 · Express 5 · TypeScript · Prisma 5.22 · PostgreSQL (Supabase) · Zod 4 · JWT (`jsonwebtoken`, Bearer token; see `docs/adr/002-jwt-bearer.md`) · bcryptjs · Vitest + Supertest. ESM (`"type": "module"`).

Every module follows strict layering, and no layer is skipped: `routes → controller → service → repository`.

| File | Role |
|---|---|
| `*.routes.ts` | Express router; applies `authMiddleware` + `validate(schema)` |
| `*.controller.ts` | Maps HTTP req/res, delegates to service, shapes the response |
| `*.service.ts` | Business logic (stats rebuild, pending-note sync, visibility checks) |
| `*.repository.ts` | Prisma queries only, no business logic |
| `*.schema.ts` | Zod request schemas |
| `API.md` | Endpoint contract for the module; update on every contract change |

Domain rules that must hold:

- **One active workout per user** (`User.activeWorkoutId`).
- **Adding an exercise creates no default set.** The first set is a frontend-only draft. The transaction `addExerciseToWorkoutWithPendingNote` fetches the pending note, creates the item with `previousNote` set and deletes the pending note; the response carries `sets: []`.
- **Completing a workout** rebuilds stats and clears `activeWorkoutId`.
- **`ExerciseUserStats` is fully rebuilt** (`rebuildExerciseStatsFromCompletedWorkouts`) after completion, deletion, or a set edit in a completed workout; never incremental. It aggregates from all COMPLETED workouts (`docs/adr/005-stats-rebuild.md`).
- **Notes carry-over** via `ExercisePendingNote` (upsert on save, deleted when the exercise is added to a workout). `WorkoutItem.notes` is the note for the current workout; `WorkoutItem.previousNote` is the one-time carry-over from the previous one.
- **Plan visibility.** A workout can only attach to a plan visible to the user (own / built-in / public); the service throws `NotFoundError` otherwise.
- **Public plans** may contain only exercises whose `creatorUserId IN (null, "1")`; otherwise the API returns `400` with the offending names.
- **Deleting a plan** cascade-deletes `WorkoutPlanItem`; `Workout.workoutPlanId` is set to `null` (`onDelete: SetNull`).
- **`WorkoutPlanVersion`** is a read-only snapshot of a plan after each change (history); `exercises` is JSON `[{exerciseId, name}]`, visible to whoever can edit the plan.

Conventions:

- **Response shape:** success `{ success: true, data }` · error `{ success: false, error }`.
- **Comments and identifiers: English. User-facing strings: Polish** (do not translate).
- Tests live next to the code (`*.test.ts`); the repository layer is mocked in service tests via `vi.mock('./workout.repository.js')`.

## Fragile spots

- `validate.ts` returns 400 on invalid input, and handlers receive the **parsed** data: unknown keys are stripped.
- **BigInt** from Prisma aggregates is serialized as a string (patched in `app.ts`).
- `config/database.ts` holds one Prisma client instance in every environment; do not create another.
- `config/constants.ts`: the "global" exercise creator is the legacy id `"1"` or `null`.
- `rateLimit.ts` (brute-force guard on auth endpoints) is skipped when `NODE_ENV=test`.
- `app.ts` builds the Express app without listening (`createApp()`), so tests can use it; `index.ts` only starts the listener, graceful shutdown and the request timeout.
- Database safety (backup before any migration, reset or bulk change): `docs/areas/two-clients.md`.

## Where to look

```
backend/src/
  index.ts            – entry point: HTTP listener, graceful shutdown, request timeout
  app.ts              – createApp(): CORS, routers, BigInt serialization, no listening
  modules/
    auth/             – register, login, session, GET /me (JWT)
    user/             – user profile
    exercise/         – exercise CRUD (global + user-created)
    workout/          – workouts, items, sets, stats, plan integration (largest module)
    plan/             – workout plan CRUD, duplicate, suggest/skip
    sync/             – pull and push for the native app (protocol: sync/API.md)
  common/middleware/  – auth.ts (JWT guard → req.userId, req.userEmail), validate.ts (Zod), rateLimit.ts
  common/errors.ts    – typed app errors (NotFoundError, ...)
  config/             – database.ts (Prisma singleton), constants.ts
  test/mockResponse.ts – chainable Express Response mock for controller tests
```

Commands (in `backend/`):

```bash
npm run dev          # prisma generate + nodemon (tsx), port 3000 (API_PORT)
npm run build        # prisma generate + tsc
npm run typecheck    # tsc --noEmit
npm test             # vitest run
npm run check        # typecheck + test
npm run seed         # seed database (also seed:plans, seed:local)
```

- Local DB (Docker, port 5433): `npm run db:local:up` / `db:local:down`. All options and Makefile targets: `docs/running-locally.md`.
- Docker: `backend/Dockerfile` (`node:20-alpine`, `npm run build`, then `node dist/index.js`) and `backend/docker-compose.yml` (env from `.env`: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `API_PORT`). Production runs on Railway (Nixpacks, not Docker): `prisma migrate deploy && node dist/index.js` (`start:railway`).
- Module API contracts: `backend/src/modules/<module>/API.md`. Full REST spec: `docs/api/openapi.yaml`.
- DB schema: `backend/prisma/schema.prisma` and `docs/modules/database.md`.
- Flows: `docs/modules/workout.md`, `docs/modules/plan.md`, `docs/modules/auth.md`, `docs/modules/exercise.md`.
