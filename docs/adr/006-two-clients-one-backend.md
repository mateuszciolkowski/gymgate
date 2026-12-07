---
paths: [frontend/src/**, mobile/src/**, mobile/app/**, backend/src/**, backend/prisma/**, shared/parity/**]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-07
---

# ADR-006 – Two Production Clients on One Backend

## Context

GymGate started as a PWA. The native app (`mobile/`, Expo, offline-first) was added on the same backend, database and user accounts, and the migration branch is merged. One person can use both clients in parallel on the same account, and installed app builds cannot be force-updated. Until now this rule lived only in the root `CLAUDE.md`.

## Decision

Both clients are supported long term, at the same time, and neither is legacy.

- Every feature or behaviour change goes into both clients in the same branch, with tests in each. A difference is deliberate only when it is recorded in `mobile/docs/DECYZJE.md`.
- Every bug report is checked in both clients and in the shared backend path before it is fixed.
- Backend contract changes and migrations are additive; every write path reaches the sync log.

## Alternative considered

Treating the PWA as legacy once the app shipped. Rejected by the owner: both are production clients on the same accounts, and people use them side by side.

## Consequences

- Domain logic exists twice (`frontend/src/`, `mobile/src/domain/`), so a change costs two implementations and two test suites.
- The backend cannot remove or repurpose a field without a plan for both clients and for old app builds.
- **Guardrail:** the Claude Code hook `.claude/hooks/check-two-clients.sh` blocks a commit that changes only one client without `Only-PWA:` / `Only-app:`; the shared fixtures in `shared/parity/*.json` run in both test suites. Details: `docs/areas/two-clients.md`.
