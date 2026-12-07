# backend

The typescript / express component of GymGate, rooted at `backend/`.

## Commands

- `make -C backend typecheck`
- `make -C backend test`

## Conventions

- Packages: npm
- Database: postgresql via prisma
- typecheck: `npm run typecheck`
- test: `npm test`
- Node 20, ESM; stack and layout: `docs/ARCHITECTURE.md`; running it locally: `docs/running-locally.md`
- Layering, never skip a layer: routes → controller → service → repository (Prisma queries only in the repository)
- Response shape: `{ success: true, data }` or `{ success: false, error }`
- Tests sit next to the code (`*.test.ts`); service tests mock the repository; integration tests (`npm run test:integration`) run on the local database only
- Each module's endpoint contract is its `API.md`; the full spec is `docs/api/openapi.yaml`

## Guards

- `backend/src/modules/*/*.routes.ts` → `docs/api/openapi.yaml`: doc-guard blocks the commit until both change
- `backend/src/modules/*/*.schema.ts` → `docs/api/openapi.yaml`: doc-guard blocks the commit until both change
- `backend/prisma/schema.prisma` → `docs/database`: doc-guard blocks the commit until both change
- `backend/prisma/migrations/*/migration.sql` → `docs/database`: doc-guard blocks the commit until both change

## Knowledge

- `bash .ai/hooks/knowledge-lookup.sh backend/<file>` lists the ADRs, lessons and area notes for a file here.
