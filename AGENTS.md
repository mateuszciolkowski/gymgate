# GymGate

Strength-training tracker with two production clients on one backend: the PWA (`frontend/`) and the native app (`mobile/`, offline-first).

Status: existing code — run `/mc-groundkeeper:audit`; reports land in docs/audit/

## Commands

- `make check` — the gate before a PR/MR (targets in the root Makefile)
- `make setup`, `make dev`, `make lint`, `make typecheck`, `make test`, `make build`
- `make guard` — doc co-change rules since BASE (origin/dev) and entry-point budgets
- `make knowledge` — rebuild .ai/knowledge-index.txt
- `make pr-check` — check a PR/MR body: make pr-check PR_BODY=<file>
- `make hooks-install` — install the git hooks
- `make docs-check` — bilingual docs: the Polish half mirrors the English one
- `make agent-help` — list the agent-layer targets
- `make processes-build`, `make processes-check`, `make e2e-up` / `make e2e PROCESS=<id>` / `make e2e-down` — business processes (`docs/processes/`, ADR 010)

## Conventions

- Commits: Conventional Commits (`feat:`, `fix:`, `docs:`, …), small and continuous; checked by the commit-msg hook.
- a change to `backend/src/modules/*/*.routes.ts` updates `docs/api/openapi.yaml` in the same change
- a change to `backend/src/modules/*/*.schema.ts` updates `docs/api/openapi.yaml` in the same change
- a change to `backend/prisma/schema.prisma` updates `docs/database` in the same change
- a change to `backend/prisma/migrations/*/migration.sql` updates `docs/database` in the same change
- a change to `mobile/src/db/schema.ts` updates `docs/database/mobile` in the same change

## Rules that are easy to break

- Two clients, one backend: the PWA and the native app are both supported long term on the same backend, database and accounts. Every change keeps both working; neither is legacy. Read `docs/areas/two-clients.md` before a change that touches shared behaviour.
- A feature or behaviour change goes into both clients in the same branch, with tests in each, unless the owner says otherwise or it only makes sense on one platform; then record it in `mobile/docs/DECYZJE.md` (parity checklist: `mobile/docs/PARYTET.md`).
- A bug report, in either client or the backend: find the root cause, read the counterpart code in the other client (`frontend/src/` ↔ `mobile/src/`, `mobile/src/domain/`) and the shared backend path, fix every client that has it with a test in each, and state in the reply where the bug was, whether the other client had it and what was fixed where.
- Backend contract changes are additive and backward compatible, and migrations never drop or rename what either client reads: installed app builds cannot be force-updated.
- Every write path reaches the sync log. A new synced table or column needs the trigger, `GET /api/sync/pull` support, a `POST /api/sync/push` operation when the app writes it, and the local schema in `mobile/src/db/`.
- Dev and prod share one database (the owner's real data). Before any migration, database reset, destructive seed or bulk data change, back it up: the `backup-guard` hook does it by itself before such commands and before merging a PR with a migration (`backend/backups/shared_backup_*.sql`, URL in the gitignored `backend/.env.backup`); elsewhere run `npm run --prefix backend backup:sql` and check the new file.
- Tests against the dev or prod site, app or API use only the test account `gymgate-test@example.com`, never another user's. Never delete or edit records it did not create (exercises, plans, workouts of others). Login and rules: `docs/areas/test-account.md`.
- A change to a file under `code:` of `docs/processes/*/process.md` updates that process (description, diagrams, collection) in the same change; skill `processes`.
- Logic that exists in both clients gets a fixture in `shared/parity/*.json`: change the fixture first, then make both suites pass.
- After an API change, update the module's `API.md` and `docs/api/openapi.yaml`, and `backend/postman/GymGate_API_Explorer.postman_collection.json` when the contract or the test flow changed.
- Comments and identifiers are English; user-facing strings are Polish and are not translated.
- Product principles are in `PRODUCT.md`, the look in `DESIGN.md`; read both before a user-facing change. Accepted ADRs win over design-skill advice (`docs/areas/design-skill.md`).
- Docs written with the agent layer (`docs/areas/`, `docs/adr/` from 006, `docs/lessons/`, `docs/database/`, `docs/open-questions.md`) are bilingual: English first, then the same content in Polish below `<!-- PL -->`; change both halves in the same commit (`make docs-check`).
- Branches start from the latest `dev`, and PRs/MRs target `dev`.
- Pushing a branch, opening a PR to `dev` and merging it into `dev` after green CI need no confirmation (owner, 2026-12-20). Anything aimed at `main` (push, PR, merge) needs the user's explicit confirmation in that moment; the push-guard hook asks.
- Before handing off, walk the manual test steps yourself wherever you can (run the command, the request, the page) and report what you saw; mark the steps only a person can do.
- Start each task by writing 3–7 checkable acceptance criteria to `$(git rev-parse --absolute-git-dir)/TASK.md`; finish-task ticks each one with its evidence.
- Run `make check` before proposing a PR/MR, and keep PRs small.
- Never weaken a guard, baseline or test to get green; fix the cause.
- Use the `Docs-Unchanged: <reason>` trailer only when the doc truly stays accurate; the reason says what changed and why the doc still holds.
- Accepted ADRs in `docs/adr/` are binding. On conflict with one, write a superseding ADR (never edit an accepted ADR) and list it under `## Decisions made` in the PR/MR.
- When you must proceed without an answer, add an entry to `docs/open-questions.md`, mark dependent code `TODO(OQ-N)` and continue with the interim decision.

## Component guides

- working in backend/ → read backend/AGENTS.md
- working in frontend/ → read frontend/AGENTS.md
- working in mobile/ → read mobile/AGENTS.md

## Knowledge

- Before changing an area, run `bash .ai/hooks/knowledge-lookup.sh <file>` and read what it lists (index: `.ai/knowledge-index.txt`).
- Capture decisions, lessons and area notes with the skills in `.ai/skills/`.

## Reading order

- `docs/ARCHITECTURE.md`
- `docs/adr/README.md`
- `docs/open-questions.md`
