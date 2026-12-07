# Module: Database

## Technology

PostgreSQL 16 managed by **Prisma ORM** (`prisma@5.22`). Production: Supabase. Local: Docker (`postgres:16-alpine`) or any PostgreSQL instance.

## Connection Configuration

```env
DATABASE_URL="postgresql://..."   # via pooler (Prisma Accelerate / PgBouncer) or direct
DIRECT_URL="postgresql://..."     # direct connection, used for migrations
```

Singleton Prisma client: `backend/src/config/database.ts`

## Schema – Tables and Relations

Tables, columns, invariants and enums are documented one file per table in [`docs/database/`](../database/README.md); the local SQLite schema of the native app is in [`docs/database/mobile/`](../database/mobile/README.md). A test compares those docs with the schema, so they are the place to look and to update (`docs/adr/008-database-docs-per-table.md`).

## Migrations

```bash
make migrate-dev   # prisma migrate dev – creates a new migration (dev environment)
make migrate       # prisma migrate deploy – applies migrations (prod/staging)
make migrate-reset # ⚠ resets DB and replays all migrations (destroys data)
```

Migration files: `backend/prisma/migrations/`  
Schema: `backend/prisma/schema.prisma`

## Local Mode (DB_ENV=local)

The `DB_ENV` switch in `.env` allows selecting the database without changing the URL:

| Value | Database | When to use |
|---|---|---|
| `remote` (default) | Supabase | prod / staging |
| `local` | Docker PostgreSQL, port 5433 | local testing, development |

Required variables in `.env`:
```env
DB_ENV=remote
DATABASE_URL_LOCAL="postgresql://postgres:postgres@localhost:5433/gymgate_local"
DIRECT_URL_LOCAL="postgresql://postgres:postgres@localhost:5433/gymgate_local"
```

### First Local Database Run

```bash
cd backend
make local-setup   # start container + migrations + seed (one-time)
# Change DB_ENV=local in .env
make dev           # backend connects to local database
```

### Available Makefile Commands

```bash
make local-up       # start PostgreSQL container (port 5433)
make local-down     # stop container (data in Docker volume persists)
make local-migrate  # apply migrations to local database
make local-seed     # seed: exercises + plans + test user with history
make local-setup    # local-up + local-migrate + local-seed (first-time setup)
make local-reset    # local-migrate + local-seed (wipe and re-seed)
```

### Test User (seed-local)

| | |
|---|---|
| Email | `test@gymgate.com` |
| Password | `Test1234!` |
| Workouts | 16 completed (4 types: chest / back / legs / shoulders-arms, 4 cycles ~3 months) |
| Data | Weight progression visible, `ExerciseUserStats` populated |
| Active workout | 1 DRAFT (chest, 2 exercises without sets) |

Script: `backend/prisma/seed-local.ts` — always uses `DATABASE_URL_LOCAL`, regardless of `DB_ENV`.

## Implementation Notes

- `BigInt.prototype.toJSON` is patched globally in `backend/src/index.ts` – enables BigInt JSON serialization.
- `DIRECT_URL` is required when `DATABASE_URL` goes through a pooler (e.g. Supabase uses PgBouncer for transactional connections).
- Singleton Prisma client (`config/database.ts`) is closed gracefully on `SIGTERM` / `SIGINT`.
