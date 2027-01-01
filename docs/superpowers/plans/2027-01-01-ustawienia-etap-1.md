# Training Settings on the Account (stage 1) Implementation Plan

> Executed natively in the session, task by task (superpowers:executing-plans).

**Goal:** The training settings kept on the device live on the account, so both clients share them and a coach or an admin can change them in stage 2.

**Architecture:** `users.trainingSettings` (JSON) holds only what was set. Same flow as ADR 149: a client sends a change, the server merges it, screens read the device's copy. Unlike ADR 149, adoption is decided key by key.

**Spec:** `docs/superpowers/specs/2027-01-01-ustawienia-przez-trenera-i-admina-design.md`

## Global Constraints

- Keys: `reserve`, `warmUp`, `plates`, `restEnabled`, `weightTracking` (boolean), `restSeconds` (60, 90, 120, 180), `weightStep` (1, 2.5, 5), `statsUnit` (`kg`, `lb`).
- The migration only adds. Device keys are overwritten, never lost.

## Review Focus

- Two devices with different settings: the first to sync wins for the keys it has, the second adds the missing ones.
- Another account on the same device: nothing of the previous one is sent.
- A server without the field: nothing is marked as sent.
- A change made offline wins over the account's value for that key only.
- An invalid value on the device is skipped, so it cannot block the others.

### Task 1: Server
Files: `schema.prisma`, migration `20270101120000_add_training_settings`, `user/trainingSettings.ts` (`saveTrainingSettings(userId, change)`), `user.repository.ts`, `auth.schema.ts` (`trainingSettings`), `auth.account.service.ts`, sync schema, service and pull, activity actions, SQL backup, docs.
Test: `user/trainingSettings.itest.ts`.

### Task 2: Shared rule
Files: `frontend/src/utils/trainingSettings.ts` = `mobile/src/domain/trainingSettings.ts`: `TrainingChange`, `TRAINING_STORAGE_KEYS`, `trainingText(value)`, `adoptTraining(account, waiting, stored) -> { use, waiting }`.
Test: `shared/parity/trainingSettings.json` in both parity suites.

### Task 3: PWA
Files: `progressionStore.ts` (`saveTraining(key, value)`, `waitingTraining`, `trainingSent`, `adoptAccountTraining(userId, account)`), `weightUnitStore.ts`, `TrainingSettingsScreen.tsx`, `AuthContext.tsx`.
Test: `AuthContext.test.tsx`.

### Task 4: App
Files: local migration `training_settings`, `profile.ts` (`setTrainingSettings`), `progressionStore.ts`, `syncHints.ts`, `apply.ts`, `contract.ts`, `issues.ts`, `wireFixture.ts`.
Test: `syncHints.test.ts`.
