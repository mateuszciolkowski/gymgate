# Architecture Decision Records — GymGate

One file per decision that is hard to reverse or easy to forget. Agents write ADRs as `accepted` when a decision is made and present them in the PR/MR; the human objects in review.

- Filename: `NNN-kebab-title.md` (three digits, as the existing records). Never renumber; supersede instead (`status: superseded`).
- Capture a decision with the `capture-decision` skill. Start from `TEMPLATE.md`.
- Front matter: `paths` (globs the decision applies to), `owner`, `status`, `date`.

## Index

| NNN | title |
|-----|-------|
| 001 | [PostgreSQL as the Database](001-postgresql.md) |
| 002 | [JWT Bearer Instead of Session Cookies](002-jwt-bearer.md) |
| 003 | [Offline-first with IndexedDB](003-offline-indexeddb.md) |
| 004 | [Context API Instead of External State Manager](004-context-api-state.md) |
| 005 | [Full Stats Rebuild Instead of Incremental Updates](005-stats-rebuild.md) |
| 006 | [Two Production Clients on One Backend](006-two-clients-one-backend.md) |
| 007 | [Agent Layer Generated from a Blueprint (mc-groundkeeper)](007-agent-layer.md) |

Next free number: 008
