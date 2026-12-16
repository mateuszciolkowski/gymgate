# Gym machines and ratio — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users name their own machines per gym, pick one per exercise in a workout, and the app learns the ratio between machines from history to give one converted progress line, weight hints and a "Zmieniłeś maszynę?" prompt.

**Architecture:** Backend stores only `gym_machines` (per user) and two new columns on `workout_items` (`gymMachineId`, `usualRatio`), exposed by REST (PWA) and sync pull/push (app). All ratio maths is a pure module duplicated in `frontend/src/utils/machineRatio.ts` and `mobile/src/domain/machineRatio.ts`, pinned by `shared/parity/machineRatio.json`. UI in both clients reads it.

**Tech Stack:** Express + Prisma + Postgres (backend), React 19 + Vite + IndexedDB (PWA), Expo + React Native + drizzle/expo-sqlite (app), vitest/jest per package.

**Spec:** `docs/superpowers/specs/2026-12-16-gym-machines-ratio-design.md` — read it first; this plan only adds decisions.

## Global Constraints

- Branch `feat/304-gym-machines` (already created from `dev`). Commits: Conventional Commits, **no AI attribution lines**. Never `git push`.
- **Never run `prisma migrate dev`, `prisma db push`, `migrate deploy` or any seed against `backend/.env` DATABASE_URL** — it is the shared dev+prod database. Write migration SQL by hand; run only `npx prisma generate`. Integration tests: `npm run test:integration` (refuses non-local DB); if the local test DB on `localhost:5433` is down, report it and skip — do not point it elsewhere.
- Migrations additive only. Old app builds must keep working: new fields optional, partial updates leave them untouched.
- Comments/identifiers English; user-facing strings Polish, exactly as given here or in the spec.
- Machine-type exercise = `equipment` ∈ {`MACHINE`, `PLATE_LOADED`, `CABLE`}. Everything else: no chip, no hint, no prompt, no conversion.
- Constants (both clients, exported): `RATIO_WINDOW_DAYS = 21`, `REFERENCE_RECENT_DAYS = 90`, `OUTLIER_SHARE = 0.25`, `SURE_SPREAD = 0.10`, `SURE_SAMPLES = 3`, `OWN_HISTORY_DAYS = 28`, `JUMP_HEAVIER = 1.3`, `JUMP_LIGHTER = 0.7`, `ROUGH_RANGE = 0.10`.
- Machine name: trimmed, 1–40 chars.
- Doc guards: `*.routes.ts`/`*.schema.ts` → `docs/api/openapi.yaml`; `schema.prisma`/migration → `docs/database` (bilingual EN + `<!-- PL -->`); sync ops → `backend/src/modules/sync/API.md`, `docs/processes/` (skill `processes`); module `API.md`.
- Two-clients hook: a commit touching only one client's logic needs `Only-PWA: <reason>` / `Only-app: <reason>` in the message.
- Per-package test commands may be run freely: `npm test -- <file>` in `backend/`, `frontend/`, `mobile/`. Not `make check`/full suites without the controller.

## Review Focus

1. A user with no default gym, all old workouts without a gym → exactly one setup, no chip/hint/prompt (test in Task 4 fixture: `setup.homeGym` cases + `hint` case "one place user").
2. Old app build sends `item.update {id, notes}` → `gymMachineId`/`usualRatio` unchanged (Task 3 itest).
3. Warm-up first set much lighter → no prompt after set 1 (Task 4 fixture `jump` case "warm-up").
4. Deleting a machine used by items → items fall back to standard, no error, history still renders (Task 2 itest + Task 4 fixture: unknown machine id treated as standard key when the machine is missing from `machineGym`).
5. Item marked `usualRatio` → its sets show as "Ostatnio" for the next standard item and count as reference (Task 5 fixture).

---

### Task 1: Database schema and migration

**Files:**
- Modify: `backend/prisma/schema.prisma` (new model `GymMachine`; `WorkoutItem` + `Gym` + `User` relations)
- Create: `backend/prisma/migrations/20261216150000_add_gym_machines/migration.sql`
- Create: `docs/database/gym_machines.md`; Modify: `docs/database/workout_items.md`, `docs/database/README.md`

- [ ] Step 1: Add model
  ```prisma
  /// A user's own machine in a gym ("Brama szeroka"); ratios between machines are computed on the devices (ADR 035).
  model GymMachine { id String @id @default(uuid()); userId String; gymId String; name String; createdAt DateTime @default(now()); updatedAt DateTime @updatedAt
    user User @relation(fields:[userId], references:[id], onDelete: Cascade); gym Gym @relation(fields:[gymId], references:[id], onDelete: Cascade); items WorkoutItem[]
    @@index([userId]) @@index([gymId]) @@map("gym_machines") }
  ```
  `WorkoutItem`: `gymMachineId String?` (relation `onDelete: SetNull`, `@@index([gymMachineId])`), `usualRatio Boolean @default(false)`.
- [ ] Step 2: Hand-write migration SQL matching Prisma's output style (see `20261213150000_add_gyms`): table, indexes, FKs, two `ALTER TABLE "workout_items" ADD COLUMN`, and trigger function `gg_sync_log_gym_machine()` inserting `("scopeUserId","entity","entityId") = (userId, 'gymMachine', id)` on INSERT/UPDATE/DELETE (OLD on delete). The existing `workout_items` trigger already logs column changes — verify by reading `20261115120000_add_sync_changes/migration.sql:65-100`.
- [ ] Step 3: `cd backend && npx prisma validate && npx prisma generate && npm run typecheck` → all pass.
- [ ] Step 4: Docs: `gym_machines.md` in the format of `gyms.md` (EN, then `<!-- PL -->` Polish), new columns in `workout_items.md`, README table list. `make docs-check` passes.
- [ ] Step 5: Commit `feat(db): gym machines and machine link on workout items (#304)`.

### Task 2: Backend gym-machine module (REST)

**Files:** Create `backend/src/modules/gym-machine/{gymMachine.schema.ts,gymMachine.repository.ts,gymMachine.service.ts,gymMachine.controller.ts,gymMachine.routes.ts,gymMachine.service.test.ts,gymMachine.itest.ts,API.md}`; Modify the app router (where `gymRouter` is mounted) to mount `/api/gym-machines`; `docs/api/openapi.yaml`.

**Interfaces — Produces:**
- `gymMachineFields = { name: z.string().trim().min(1,"Nazwa jest wymagana").max(40) }`, `createGymMachineBody = { id?: uuid, gymId: uuid, name }`, `updateGymMachineBody = { name? }` (exported, reused by sync in Task 3).
- Service: `listMachines(userId)`, `createMachine(data, userId, stamp?)` (idempotent on client `id`; gym must pass `findVisibleGym`, else `NotFoundError("Nie znaleziono siłowni")`; an existing id owned by someone else → `ForbiddenError`), `updateMachine(id, data, userId, stamp?)`, `deleteMachine(id, userId)` (another user's → `NotFoundError("Nie znaleziono maszyny")`), `ownMachineId(userId, id: string|null|undefined): Promise<string|null|undefined>` — returns the id when it is the user's, `null` when sent but not theirs / missing (item saved without it), `undefined` when not sent.
- REST: `GET /api/gym-machines` → `{success,data: GymMachine[]}`; `POST /` 201; `PATCH /:id`; `DELETE /:id` 204/200 as gyms do.

- [ ] Step 1: Service unit tests (mock repository, like `gym` tests if any, else `workout.service.test.ts` style): create idempotent retry returns existing; invisible gym → NotFound; `ownMachineId` three outcomes.
- [ ] Step 2: Run → fail. Step 3: implement layers (routes → controller → service → repository). Step 4: unit tests pass, `npm run typecheck`.
- [ ] Step 5: itest `gymMachine.itest.ts` (copy setup from `gym.itest.ts`): user B cannot list/patch/delete A's machine; deleting a machine sets `workout_items.gymMachineId` to null; deleting the gym deletes its machines.
- [ ] Step 6: `API.md` + `openapi.yaml` (schemas `GymMachine`, paths). Commit `feat(api): gym machines endpoints (#304)`.

### Task 3: Items and sync carry the machine

**Files:** Modify `backend/src/modules/workout/{workout.schema.ts,workout.service.ts,workout.repository.ts}`, `backend/src/modules/sync/{sync.schema.ts,sync.service.ts,sync.pull.service.ts,sync.pull.repository.ts,sync.repository.ts,API.md}`, `docs/api/openapi.yaml`, `backend/src/modules/workout/API.md`, affected `docs/processes/*/` (use skill `processes`), itests `sync-push.itest.ts`, `sync-pull.itest.ts`, workout itest.

**Interfaces — Consumes:** Task 2 `gymMachineFields`, `ownMachineId`, service create/update/delete. **Produces:** pull entity `"gymMachine"` rows `{id,gymId,name,createdAt,updatedAt}`; items in pull include `gymMachineId`, `usualRatio`; push ops `gymMachine.create {id,gymId,name}`, `gymMachine.update {id,name}`, `gymMachine.delete {id}`; `item.add` and `item.update` accept optional `gymMachineId: uuid|null`, `usualRatio: boolean`.

- [ ] Step 1: itests first: (a) `item.update {id, notes}` without new fields leaves `gymMachineId`/`usualRatio` unchanged; (b) one push batch `gymMachine.create` + `item.add {gymMachineId}` links them; (c) `item.add` with another user's machine id → item saved, `gymMachineId` null; (d) pull snapshot and incremental include own machines only and item fields; (e) REST POST `/api/workouts/:id/exercises` and PATCH `/api/workouts/items/:id` accept and return both fields.
- [ ] Step 2: implement: `addExerciseToWorkoutBody`/`updateWorkoutItemBody` gain optional fields; service resolves `gymMachineId` through `ownMachineId`; repository writes only defined fields; `itemSelect` adds the two columns; `CURRENT_ENTITIES` adds `gymMachine`; snapshot page 1 sends the user's machines (as gyms), incremental maps missing rows to deletes; `item.update` keeps LWW on `updatedAt`.
- [ ] Step 3: `npm test` (unit) in backend, `npm run test:integration` if local DB up, `npm run typecheck`.
- [ ] Step 4: docs (sync API.md op list, openapi, workout API.md, processes). Commit `feat(sync): machine on workout items and gym machine ops (#304)`.

### Task 4: Ratio domain module in both clients

**Files:** Create `shared/parity/machineRatio.json`, `frontend/src/utils/machineRatio.ts`, `mobile/src/domain/machineRatio.ts`; Modify `frontend/src/utils/parity.test.ts`, `mobile/src/domain/parity.test.ts`.

**Interfaces — Produces (identical in both files):**
```ts
export type SetupKey = string; // "m:<machineId>" | "g:<gymId>" | "g:none"
export type RatioStatus = "reference" | "usual" | "sure" | "rough" | "unknown";
export interface SetupRatio { factor: number | null; status: RatioStatus; samples: number; sessions: number }
export interface RatioResult { reference: SetupKey | null; setups: Record<SetupKey, SetupRatio> }
export interface RatioSession { workoutId: string; date: string; setup: SetupKey; usualRatio: boolean; value: number }
export const isMachineExercise: (equipment: string | null | undefined) => boolean;
export function homeGymId(defaultGymId: string | null, workouts: { gymId?: string | null }[]): string | null; // default, else gym with most workouts, else null
export function setupKey(item: { gymMachineId?: string | null }, workoutGymId: string | null | undefined, home: string | null, machineGym: Record<string, string>): SetupKey; // machine id unknown to machineGym → treated as standard of the workout gym; null gym → home
export function ratioSessions(workouts: WorkoutLike[], exerciseId: string, home: string | null, machineGym: Record<string,string>): RatioSession[]; // COMPLETED only, value = best estimate1RM of the item's sets, items without sets skipped
export function machineRatios(sessions: RatioSession[], now: string): RatioResult;
export function withMachinePriors(byExercise: Record<string, RatioResult>): Record<string, RatioResult>; // "m:" keys with 0 samples get median factor of the same key in other exercises (status sure|rough there), status "rough"
export function effectiveSetup(key: SetupKey, usualRatio: boolean, ratios: RatioResult): SetupKey; // usual → ratios.reference ?? key
export function convertSeries<P extends { workoutId: string; value: number }>(points: P[], sessions: RatioSession[], ratios: RatioResult): { points: P[]; skipped: number };
export type MachineHint = { kind: "sure"; weight: number } | { kind: "rough"; min: number; max: number } | { kind: "unknown" };
export function machineHint(a: { current: SetupKey; usualRatio: boolean; sessions: RatioSession[]; ratios: RatioResult; referenceWeight: number | null; step: number; now: string }): MachineHint | null;
export function weightJump(setsSoFar: { weight: number; reps: number }[], lastBest: number | null): "heavier" | "lighter" | null;
export function bestMatchingSetup(currentValue: number, referenceLevel: number, ratios: RatioResult, candidates: SetupKey[]): SetupKey | null; // smallest |value*factor/level − 1|, only when ≤ 0.15
export function lastSetupFor(workouts: WorkoutLike[], exerciseId: string, gymKey: string | null, excludeWorkoutId: string, machineGym: Record<string,string>): { gymMachineId: string | null; usualRatio: boolean };
```
`WorkoutLike` = the client's existing workout type (`Workout` in PWA, the shape `listWorkouts` returns in the app) with `gymId` and items carrying `exerciseId`, `gymMachineId?`, `usualRatio?`, `sets`.

Algorithm (spec "Ratio algorithm"), exact rules:
- reference: ignore `usualRatio` sessions; count sessions per setup with `now − 90d ≤ date ≤ now`; highest count wins; tie → latest session date; no session in 90 days → same over all sessions; no sessions → `null`.
- usual sessions get `setup = reference` before samples are taken.
- sample for a non-reference session with `value > 0`: reference sessions with `|Δdate| ≤ 21 days` (inclusive); `level = median(values)`; `sample = level / value`. Median of even count = mean of the middle two.
- factor: `m = median(samples)`; if `samples ≥ 3`: `kept = samples with |s/m − 1| ≤ 0.25`, `factor = median(kept)`; else `kept = samples`, `factor = m`.
- status: 0 samples → `unknown` (factor null); `kept.length ≥ 3` and every kept `|s/factor − 1| ≤ 0.10` → `sure`; else `rough`. Reference → `reference`, factor 1.
- `machineHint`: null if not machine context (caller filters), if the effective current setup has a session within 28 days before `now`, or if no other setup has sessions. Usual → null. `sure`: `floor((referenceWeight / factor) / step) * step`; `rough`: `round(w*0.9/step)*step`..`round(w*1.1/step)*step`; `unknown` or `referenceWeight` null → `{kind:"unknown"}`.
- `weightJump`: e1RM of each set (`estimate1RM`); `lastBest` null → null; any set `> 1.3 × lastBest` → `"heavier"`; `setsSoFar.length ≥ 2` and max `< 0.7 × lastBest` → `"lighter"`.
- `convertSeries`: point of a session on setup with status reference/usual/sure/rough → `value × factor`; unknown → dropped and counted in `skipped`.

- [ ] Step 1: Write `machineRatio.json` with groups `homeGym`, `setupKey`, `ratios`, `priors`, `convert`, `hint`, `jump`, `match`, `lastSetup`, `_doc`. Must include: one-place user (null gyms, no default → one key); default-gym reference; reference moving to "Brama wąska" after 90 days of use; window boundary 21 vs 22 days; 3 samples with one outlier 40 % off (dropped, sure); 2 samples (rough); spread 15 % (rough); usual session counts as reference; deleted machine id → standard key; warm-up 2 sets case (set1 light, set2 normal → null); heavier jump; worked example from the spec (ref e1RM ≈ 50, sessions 27/29/28 → factor ≈ 1.786, sure; `sure` hint for ref weight 40, step 2.5 → 22.5).
- [ ] Step 2: add parity blocks to both `parity.test.ts`; run `cd frontend && npx vitest run src/utils/parity.test.ts` and `cd mobile && npx jest src/domain/parity.test.ts` → fail.
- [ ] Step 3: implement both modules (reuse `estimate1RM` from `strengthMetrics`). Step 4: both pass; typecheck both packages.
- [ ] Step 5: Commit `feat(stats): machine ratio module in both clients (#304)`.

### Task 5: Same-setup "Ostatnio" and progression

**Files:** Modify `frontend/src/utils/previousSets.ts`, `mobile/src/domain/previousSets.ts`, `frontend/src/utils/progression.ts` + `mobile/src/domain/progression.ts` (`exerciseHistory` only), `shared/parity/previousSets.json`, `shared/parity/progression.json`, callers (`frontend/src/features/workouts/components/workout-detail/useWorkoutHistory.ts`, `mobile/src/features/workouts/queries.ts`) and both parity tests.

**Interfaces — Consumes:** Task 4. **Produces:** `computePreviousSets(workouts, excludeWorkoutId, setupOf?: (workout, item) => SetupKey, currentSetupOf?: (exerciseId) => SetupKey)` and `exerciseHistory(workouts, current, setupOf?, currentSetupOf?)` — when both callbacks are given, only items with `setupOf(...) === currentSetupOf(exerciseId)` count; omitted → today's behaviour (existing fixture cases unchanged). Callers build them from `setupKey` + `effectiveSetup` for machine-type exercises, and return a constant for others.

- [ ] Step 1: fixture cases: two gyms, current on gym B → previous sets from B only; current on B with no B history → none; usual item at B counts as reference for a standard-home current. Step 2 fail; Step 3 implement; Step 4 pass both suites. Step 5 Commit `feat(workouts): last sets and suggestions per machine (#304)`.

### Task 6: App data layer

**Files:** `mobile/src/db/schema.ts` (table `gym_machines`: id, gym_id, name, created_at, updated_at; `workout_items`: `gym_machine_id` text null, `usual_ratio` integer boolean default 0), new `mobile/src/db/migrations/0008_gym_machines.sql` + journal/`migrations.ts` per drizzle convention used by 0007, `mobile/src/sync/apply.ts` (upsert/delete/prune `gymMachine`, item fields), outbox entity enum, `mobile/src/sync/issues.ts` label "Maszyna", new `mobile/src/db/repositories/gymMachines.ts`, `mobile/src/db/repositories/items.ts`, one-time full snapshot after update (same mechanism as the gyms rollout — find it in `mobile/src/sync/`), tests next to repos.

**Produces:** `listMachines(db): GymMachineRow[]`, `createMachine(db, {gymId, name}) → row` (emits `gymMachine.create`), `renameMachine(db, id, name)`, `deleteMachine(db, id)` (nulls local items' `gym_machine_id`, emits delete), `setItemMachine(db, itemId, {gymMachineId, usualRatio})` (emits `item.update` with both fields), `addItem` gains optional `{gymMachineId, usualRatio}` and includes them in `item.add`. `machineGymMap(db): Record<string,string>`.

- [ ] TDD per function (repository tests exist for items — follow them); `npm run typecheck && npm run lint` in mobile; commit with `Only-app: data layer; PWA counterpart in the next commit`.

### Task 7: PWA data layer

**Files:** `frontend/src/utils/localStore.ts` (store `gymMachines`), new `frontend/src/utils/gymMachines.ts` (mirror of `utils/gyms.ts`: `refreshGymMachines`, `addGymMachine` with client UUID + offline queue entity `"gymMachine"`, `renameGymMachine`, `deleteGymMachine`, `useGymMachines()`), `frontend/src/contexts/data/useWorkoutExerciseActions.ts` (add item with `{gymMachineId, usualRatio}`; new `setItemMachine(itemId, {gymMachineId, usualRatio})` via PATCH `/api/workouts/items/:id`), `frontend/src/types` item fields, tests next to them.

- [ ] TDD; `npx vitest run <files>`; `npm run typecheck`; commit `Only-PWA: data layer; app counterpart in the previous commit`.

### Task 8: Workout UI in both clients

**Files (app):** `mobile/src/features/workouts/{WorkoutItemHeader.tsx,WorkoutItemCard.tsx,WorkoutExerciseList.tsx,queries.ts}`, new `mobile/src/features/workouts/MachineSheet.tsx`, `MachineHint.tsx`, `WeightJumpSheet.tsx`; item creation paths (add exercise, from plan, swap) call `lastSetupFor`. **(PWA):** same names under `frontend/src/features/workouts/components/workout-detail/` and the PWA add-item paths.

Behaviour and copy (verbatim):
- Chip under the name (machine-type only; shown when the gym has machines, the exercise has 2+ setups, or the item is on a non-reference setup): `"<name> · <gym>"`, standard → `"Standardowa · <gym>"`, usual → append `" · jak zwykle"`. Tap → MachineSheet.
- "⋯" menu item `"Zmień maszynę"` (machine-type only) → MachineSheet.
- MachineSheet title `"Na której maszynie?"`; rows `"Standardowa · <gym>"`, machines of the workout's gym (workout without gym → home gym) `"<name> · <gym>"`, current one ticked; toggle row `"Takie samo przełożenie jak zwykle"` (tick when on); `"+ Dodaj maszynę"` → inline text field placeholder `"np. Brama szeroka"`, button `"Dodaj"`; each machine row has rename/delete (delete confirm: `"Usunąć maszynę „<name>”? Treningi na niej wrócą do standardowej."`).
- MachineHint (in the insights area) — copy from spec section "Hint": `sure` → `"Na tej maszynie to ok. <w> kg — tyle co Twoje <refW> kg na <ref name · gym>."` + button `"Wpisz <w> kg"` (fills the first empty set's weight); `rough` → `"Ta maszyna ma inne przełożenie. Spróbuj ok. <min>–<max> kg i dobierz."`; `unknown` → `"Ta maszyna może mieć inne przełożenie niż zwykle. Zacznij lżej i dobierz ciężar."` + `"Takie samo jak zwykle"` (sets usualRatio) + `"Inne — dobiorę"` (dismisses for this item).
- WeightJumpSheet after a saved set when `weightJump` ≠ null, at most once per item (dismissal stored on device keyed `machineAsked:<itemId>`): title `"Ciężar mocno inny niż ostatnio"`, text `"Zmieniłeś maszynę?"`, options `"Nie, ta sama"`, setups as in MachineSheet with `bestMatchingSetup` first marked `"pasuje"`, `"+ Dodaj maszynę"`.
- Numbers formatted with existing `formatNumber`.
- Ratios for hints, matching and the Maszyny tab go through `withMachinePriors` over the exercises of the current workout (workout) / the one exercise plus others that used the same machines (tab), so a gate learned on one exercise helps another.

- [ ] Component tests in each client for: chip hidden for one-place user; menu item only for machine-type; sheet pick calls `setItemMachine`; hint `sure` button fills weight; jump sheet shown once. Commit (both clients together) `feat(workouts): choose machine, weight hint and machine change prompt (#304)`.

### Task 9: Exercise screen "Maszyny" and converted Trend

**Files:** `mobile/src/features/stats/{StatsExerciseScreen.tsx,queries.ts}`, new `mobile/src/features/stats/MachinesTab.tsx`; `frontend/src/features/stats/components/StatsExerciseDetailScreen.tsx`, new `MachinesTab.tsx` beside it.

- Tab label `"Maszyny"` after `"Wersje"`, only for machine-type exercises with sessions on 2+ setups.
- Card per setup: title `"<name> · <gym>"`; badge `"Twoja zwykła"` (reference), `"Przełożenie znane"` / `"Przełożenie wstępne"` / `"Przełożenie jeszcze nieznane"` / `"Jak zwykle"`; lines `"≈ <factor 1 dp>× względem <ref>"`, `"Treningi: <n>"`, `"Ostatnio: <sets>"`, `"Najlepszy szacowany 1RM: <kg> kg"`, and on non-reference with factor `"40 kg na <ref> ≈ <x> kg tutaj"` (40 = reference's last top weight, rounded to step).
- Footer: `"Apka uczy się przełożenia z Twoich treningów: porównuje wyniki z tego samego okresu i bierze środkową wartość, więc jeden słabszy dzień nic nie psuje."`
- Trend: chart series via `convertSeries`; when `skipped > 0` note `"<n> treningów na maszynach bez znanego przełożenia — patrz Maszyny"`.
- [ ] Component tests both clients (tab hidden for one setup; card statuses; trend note). Commit `feat(stats): machines tab and converted trend (#304)`.

### Task 10: ADR, parity docs, gate

- [ ] ADR `docs/adr/035-gym-machines-ratio-on-device.md` via skill `capture-decision` (bilingual): approach A, setup rule (null gym = home gym), constants, same-setup-only progression, usualRatio; add to `docs/adr/README.md`.
- [ ] `mobile/docs/PARYTET.md` row; `docs/open-questions.md` untouched unless something was left open.
- [ ] `rtk proxy make check` (controller asks the owner first per CLAUDE.md test policy) → green. Commit `docs: ADR 035 gym machines ratio (#304)`.
