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
- **`WorkoutPlanVersion`** is the snapshot of one plan version (ADR 046): a normal edit corrects the row of `WorkoutPlan.currentVersion`, "new version" adds the next row; `exercises` is JSON `[{exerciseId, name}]`, visible to whoever can edit the plan. A workout stores `workoutPlanVersion`; without it the version current at its date applies.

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

---

<!-- PL -->

# Backend: warstwy i reguły domenowe

## Jak to działa

Stack: Node.js 20 · Express 5 · TypeScript · Prisma 5.22 · PostgreSQL (Supabase) · Zod 4 · JWT (`jsonwebtoken`, Bearer token; zob. `docs/adr/002-jwt-bearer.md`) · bcryptjs · Vitest + Supertest. ESM (`"type": "module"`).

Każdy moduł trzyma się ścisłego podziału na warstwy i żadnej warstwy się nie pomija: `routes → controller → service → repository`.

| Plik | Rola |
|---|---|
| `*.routes.ts` | Router Expressa; stosuje `authMiddleware` + `validate(schema)` |
| `*.controller.ts` | Mapuje HTTP req/res, deleguje do serwisu, kształtuje odpowiedź |
| `*.service.ts` | Logika biznesowa (przebudowa statystyk, synchronizacja oczekującej notatki, sprawdzanie widoczności) |
| `*.repository.ts` | Wyłącznie zapytania Prisma, bez logiki biznesowej |
| `*.schema.ts` | Schematy żądań Zod |
| `API.md` | Kontrakt endpointów modułu; aktualizuj przy każdej zmianie kontraktu |

Reguły domenowe, które muszą być spełnione:

- **Jeden aktywny trening na użytkownika** (`User.activeWorkoutId`).
- **Dodanie ćwiczenia nie tworzy domyślnej serii.** Pierwsza seria to szkic istniejący tylko na frontendzie. Transakcja `addExerciseToWorkoutWithPendingNote` pobiera oczekującą notatkę, tworzy pozycję z ustawionym `previousNote` i usuwa oczekującą notatkę; odpowiedź zawiera `sets: []`.
- **Zakończenie treningu** przebudowuje statystyki i czyści `activeWorkoutId`.
- **`ExerciseUserStats` jest przebudowywane w całości** (`rebuildExerciseStatsFromCompletedWorkouts`) po zakończeniu, usunięciu lub edycji serii w zakończonym treningu; nigdy przyrostowo. Agreguje dane ze wszystkich treningów COMPLETED (`docs/adr/005-stats-rebuild.md`).
- **Przenoszenie notatek** przez `ExercisePendingNote` (upsert przy zapisie, usuwana, gdy ćwiczenie zostaje dodane do treningu). `WorkoutItem.notes` to notatka do bieżącego treningu; `WorkoutItem.previousNote` to jednorazowe przeniesienie z poprzedniego.
- **Widoczność planu.** Trening można podpiąć tylko do planu widocznego dla użytkownika (własny / wbudowany / publiczny); w przeciwnym razie serwis rzuca `NotFoundError`.
- **Plany publiczne** mogą zawierać tylko ćwiczenia, których `creatorUserId IN (null, "1")`; w przeciwnym razie API zwraca `400` z nazwami ćwiczeń naruszających tę regułę.
- **Usunięcie planu** kaskadowo usuwa `WorkoutPlanItem`; `Workout.workoutPlanId` jest ustawiane na `null` (`onDelete: SetNull`).
- **`WorkoutPlanVersion`** to migawka jednej wersji planu (ADR 046): zwykła edycja poprawia wiersz `WorkoutPlan.currentVersion`, „nowa wersja” dodaje kolejny wiersz; `exercises` to JSON `[{exerciseId, name}]`, widoczny dla każdego, kto może edytować plan. Trening zapisuje `workoutPlanVersion`; bez niego obowiązuje wersja bieżąca w jego dniu.

Konwencje:

- **Kształt odpowiedzi:** sukces `{ success: true, data }` · błąd `{ success: false, error }`.
- **Komentarze i identyfikatory: po angielsku. Teksty widoczne dla użytkownika: po polsku** (nie tłumacz).
- Testy leżą obok kodu (`*.test.ts`); warstwa repozytorium jest mockowana w testach serwisów przez `vi.mock('./workout.repository.js')`.

## Wrażliwe miejsca

- `validate.ts` zwraca 400 przy niepoprawnych danych wejściowych, a handlery dostają **sparsowane** dane: nieznane klucze są usuwane.
- **BigInt** z agregatów Prismy jest serializowany jako string (załatane w `app.ts`).
- `config/database.ts` trzyma jedną instancję klienta Prisma w każdym środowisku; nie twórz kolejnej.
- `config/constants.ts`: „globalny” twórca ćwiczeń to legacy id `"1"` lub `null`.
- `rateLimit.ts` (ochrona przed brute force na endpointach auth) jest pomijany, gdy `NODE_ENV=test`.
- `app.ts` buduje aplikację Express bez nasłuchiwania (`createApp()`), dzięki czemu testy mogą jej używać; `index.ts` uruchamia tylko listener, graceful shutdown i timeout żądań.
- Bezpieczeństwo bazy danych (backup przed każdą migracją, resetem lub masową zmianą): `docs/areas/two-clients.md`.

## Gdzie szukać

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

Polecenia (w `backend/`):

```bash
npm run dev          # prisma generate + nodemon (tsx), port 3000 (API_PORT)
npm run build        # prisma generate + tsc
npm run typecheck    # tsc --noEmit
npm test             # vitest run
npm run check        # typecheck + test
npm run seed         # seed database (also seed:plans, seed:local)
```

- Lokalna baza (Docker, port 5433): `npm run db:local:up` / `db:local:down`. Wszystkie opcje i targety Makefile: `docs/running-locally.md`.
- Docker: `backend/Dockerfile` (`node:20-alpine`, `npm run build`, potem `node dist/index.js`) oraz `backend/docker-compose.yml` (env z `.env`: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `API_PORT`). Produkcja działa na Railway (Nixpacks, nie Docker): `prisma migrate deploy && node dist/index.js` (`start:railway`).
- Kontrakty API modułów: `backend/src/modules/<module>/API.md`. Pełna specyfikacja REST: `docs/api/openapi.yaml`.
- Schemat bazy: `backend/prisma/schema.prisma` i `docs/modules/database.md`.
- Przepływy: `docs/modules/workout.md`, `docs/modules/plan.md`, `docs/modules/auth.md`, `docs/modules/exercise.md`.
