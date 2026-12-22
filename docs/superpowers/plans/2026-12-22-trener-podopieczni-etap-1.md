# Coach and trainees, stage 1: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A coach changes a trainee's plans from the PWA and the trainee sees one message with what changed, in the PWA and in the app.

**Architecture:** Plans stay rows of the trainee (`creatorUserId`), so sync, offline and installed builds work unchanged. A new backend module `coach` holds links, atomic publishing and notices over REST. The PWA coach panel edits a local draft and publishes it in one request.

**Tech Stack:** Express, Prisma, PostgreSQL; React 19, Vite, vitest; Expo, SQLite, jest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-trener-podopieczni-design.md`

## Global Constraints

- No sets or repetitions in plans.
- Two new tables, no change to existing ones; the migration writes no rows. Back up and compare row counts before and after.
- Never use the shared dev/prod database for tests: a throwaway local PostgreSQL through `TEST_DATABASE_URL`, name ending in `_test`.
- Every coach request checks an ACTIVE link on the server. Never returned to a coach: e-mail, phone, body weight, gyms, machines, notes, a running workout.
- One coach per person; a code is single-use, valid 7 days, stored only as a SHA-256 hash.
- User-facing text is Polish, identifiers and comments English; no AI attribution in commits or PRs.
- PRs target `dev`; each one passes `make check` and CI first.

## Review Focus

1. The trainee's workout started offline on a day the coach deleted: it is saved without a plan, sets included (Task 1).
2. An offline tap older than the coach's publish arrives later: it does not undo the publish (Task 3).
3. Two publishes at once, or a double tap: one wins, the other gets 409, never half a plan (Task 3).
4. The link ends while the coach has the editor open: 403 and the draft stays in the browser (Tasks 3 and 6).
5. A notice arrives during a workout: shown only after it ends (Tasks 4 and 5).

---

## PR 1: workouts survive a changed plan

### Task 1: Server accepts a workout from a deleted day and a skip of a removed exercise

**Files:** Modify `backend/src/modules/sync/sync.service.ts` (`workout.create`), `backend/src/modules/workout/workout.service.ts` (`skipPlanExercise`). Test: `backend/src/modules/sync/sync-push.itest.ts`, the workout service test.

**Produces:** `workout.create` with an unknown `workoutPlanId` is `applied` with `workoutPlanId = null`; a plan of another user is still rejected.

- [ ] Failing tests: "a workout of a deleted plan is created without it and takes its sets"; "another user's private plan is still rejected"; "skipping an exercise no longer in the plan is recorded".
- [ ] Catch only `NotFoundError` from `planForNewWorkout` in the sync handler. Drop the plan-membership check in `skipPlanExercise`; keep the owner check. The id is stored only when the exercise exists.
- [ ] Run both test files, expect PASS. Update `docs/processes`, OpenAPI and `API.md` where they name these errors. Commit `fix(sync): keep an offline workout whose plan was deleted`.

## PR 2: backend module `coach`

### Task 2: Links by invitation

**Files:** Create `backend/src/modules/coach/coach.{routes,controller,service,repository,schema}.ts`, `API.md`, `coach.itest.ts`; a migration `add_coach`. Modify `backend/prisma/schema.prisma`, `backend/src/app.ts`, `docs/database`, `docs/api/openapi.yaml`, ADR 074.

**Produces:**
- `CoachLink { id, coachUserId, clientUserId?, status PENDING|ACTIVE|ENDED, codeHash? unique, expiresAt, createdAt, acceptedAt?, endedAt? }`, with a partial unique index on `clientUserId WHERE status = 'ACTIVE'`.
- `CoachPlanNotice { id, clientUserId, coachUserId? (SetNull), coachName, planKey, planName, kind CREATED|UPDATED|DELETED|ACTIVATED, version?, changes Json, activePlanName?, createdAt, seenAt? }`. Rows stay after being read: Task 3 needs their times.
- `POST /api/coach/invites` → `{ id, code, expiresAt }`; `POST /invites/preview` and `POST /invites/accept` with `{ code }` → `{ coachName }`; `DELETE /links/:id` by either side (also cancels an invitation).
- `GET /api/coach/me` → `{ coach: { linkId, name } | null, isCoach, notices }`; `POST /api/coach/notices/seen { ids }`.
- `GET /api/coach/clients` → `{ clients: [{ linkId, userId, firstName, lastName, lastWorkoutAt, workoutsThisWeek, activePlanName }], invites: [{ id, expiresAt }] }`, longest without a workout first.
- `requireClient(coachId, clientId): Promise<void>` throws `ForbiddenError`.

- [ ] Failing tests: accept makes an ACTIVE link; a used, expired or unknown code gives the same 404 text; own code 400; a second coach 409; a stranger and an ended link get 403; neither response holds an e-mail or phone; deleting an account removes its links.
- [ ] Code: 8 characters from an alphabet without look-alikes, from `crypto.randomInt`; rate-limit preview and accept with the existing `express-rate-limit`.
- [ ] Run the file, expect PASS; commit `feat(coach): link a coach and a trainee by an invitation`.

### Task 3: Publishing a plan

**Files:** Create `backend/src/modules/coach/planChanges.ts` with its test and `shared/parity/coachChanges.json`. Modify the `coach` module and `sync.service.ts` (`plan.update`, `plan.newVersion`, `plan.delete`, `profile.setActivePlan`).

**Produces:**
- `GET /api/coach/clients/:clientId/plans` → `{ plans, activePlanKey, exercises, changedByClient: { [planKey]: iso } }` (`exercises` = that person's own ones).
- `POST /api/coach/clients/:clientId/plans/publish` with `{ planKey: string | null, name, days: [{ id: string | null, dayName, shortName, dayOptional, exerciseIds, alternatives, supersetGroups }], base: [{ id, updatedAt }], activate }` → `{ planKey, version, noticeId }`.
- `POST …/active-plan { planKey }`; `DELETE …/plans/:planKey`.
- `planChanges(before, after): { days: [{ name, kind: "added"|"removed"|"changed", renamedFrom?, added: string[], removed: string[], reordered, alternativesChanged, supersetsChanged }], daysReordered, startsVersion }`.

- [ ] Fixture cases first: exercise added, removed, reordered; day added, removed, renamed; only alternatives, only supersets, only names or day order (`startsVersion` false); nothing changed.
- [ ] Failing tests: a publish raises every day to one version and leaves one notice; the previous version keeps its old exercises; a failure midway changes nothing; a stale `base` and the second of two equal publishes give 409; nothing changed gives 400 and no notice; the coach's private exercise and another person's day id are refused; the active plan cannot be deleted (409); deleting another plan keeps its workouts and sets; an ended link gives 403.
- [ ] Failing sync tests: `plan.update`, `plan.newVersion`, `plan.delete` and `profile.setActivePlan` made before the last notice for that plan return `superseded`; made after it they apply; without a coach all behave as today.
- [ ] Implement inside `runInUserTx(clientId, …)`, link check included, reusing `PlanRepository.create/update/startNewVersion`. Start the version before writing the new exercises, so the old snapshot stays. A day counts as removed when it is in `base` and not in `days`.
- [ ] Run, expect PASS; update OpenAPI, `API.md`, Postman, the new process `docs/processes/`; commit `feat(coach): publish a trainee's plan with one notice`. Before the merge: backup and row counts; after the deploy: row counts again.

## PR 3: the trainee's side, both clients

### Task 4: PWA

**Files:** Create `frontend/src/features/coach/{coachApi.ts,CoachRow.tsx,PlanChangedDialog.tsx,noticeText.ts}` with tests, `frontend/src/utils/workoutPlanSnapshot.ts`. Modify the settings screen, `AuthenticatedApp.tsx`, `useWorkoutPlan.ts`, the privacy policy page.

**Produces:** `noticeLines(notice): string[]` (texts pinned in `shared/parity/coachChanges.json`); `planForWorkout(workout, livePlan)` returns the day saved at the start while the workout is a DRAFT, otherwise the live one.

- [ ] Failing tests: "Mam kod od trenera" → consent text from the spec → "Zgadzam się"; "Nie teraz" shares nothing; `?trener=<code>` opens the same screen after login; "Zakończ współpracę" asks first.
- [ ] Failing tests: "Trener zmienił Twój plan" lists all unread notices, newest first; "OK" marks them read; hidden during a DRAFT workout and shown after it; plans and the active plan are refreshed before it opens; no request offline.
- [ ] Failing tests: a running workout keeps its day after a publish; a finished one drops the saved day.
- [ ] Implement, run the files, expect PASS.

### Task 5: Native app

**Files:** Create `mobile/src/features/coach/` with the same parts. Modify `SettingsScreen.tsx`, `mobile/app/(app)/_layout.tsx`, `WorkoutScreen.tsx`, `useLiveActivity.ts`, `mobile/src/db/repositories/workouts.ts` (`skipPlanExercise`), `mobile/src/db/` (a local table for the saved day), `docs/database/mobile`.

- [ ] The same tests as Task 4 without the link, on the same fixtures; the notice check runs after a successful sync.
- [ ] Commit Tasks 4 and 5 together: `feat(coach): show the trainee their coach and what changed`. Update PARYTET, DECYZJE (the coach panel is PWA only) and both halves of the docs.

## PR 4: coach panel (PWA)

### Task 6: "Podopieczni"

**Files:** Create `frontend/src/features/coach/{ClientsScreen,ClientScreen,ClientPlanEditor,PublishSummary}.tsx`, `clientPlanDraft.ts`, with tests. Modify `NavigationDrawer.tsx`, settings ("Zostań trenerem"), `AuthenticatedApp.tsx`, `PlanFormScreen.tsx` (extract the exercise list into `PlanItemsEditor.tsx`), `ExerciseSelectionModal.tsx` (accept a list of exercises).

**Produces:** `PlanItemsEditor({ items, onChange, exercises })`, used by the plan form and the coach editor; `clientPlanDraft` = `draftFromGroup`, `publishBody`, `changedDays`, `saveDraft`, `loadDraft`, stored under coach + client + plan.

- [ ] Move the list first with no behaviour change; the existing plan form tests stay green unedited.
- [ ] Failing tests: the menu entry shows only with a trainee or a valid invitation; the draft survives a reload; "Wyślij podopiecznemu" shows the number of changed days and the same summary as the trainee's dialog; 409 offers "Wczytaj aktualny plan" and "Zastąp moją wersją" (the second takes the new `base` and sends again); 403 and offline keep the draft; "Daj jej mój plan" lists private exercises to replace; "Usuń plan" is missing on the active plan; "Zmieniony przez podopiecznego" shows its date.
- [ ] Leaving with an unsent draft offers "Wyślij i wyjdź" and "Zostaw szkic i wyjdź", through `useLeaveGuard`.
- [ ] Commit with `Only-PWA: the coach panel is PWA only in stage 1`.

### Task 7: Walk and hand-off

- [ ] On a throwaway database with two accounts at 390 px: invite, accept, edit two days, publish, read the message, start a workout, publish again during it, finish it, read the second message, delete a plan, disconnect.
- [ ] One fresh reviewer reads each PR before its merge; fix what it confirms. Then `finish-task`.
