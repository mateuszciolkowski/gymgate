# frontend

The typescript / react component of GymGate, rooted at `frontend/`.

## Commands

- `make -C frontend lint`
- `make -C frontend typecheck`
- `make -C frontend test`
- `make -C frontend build`

## Conventions

- Packages: npm
- lint: `npm run lint`
- typecheck: `npm run typecheck`
- test: `npm test`
- Node 20; `DataContext` (`src/contexts/data`) is the only global store, and new global state goes only there
- Every workout change goes through `sendChange` (ADR 124): UI, then IndexedDB with its queue entry in one transaction, then the API call; the entry goes away only after our API answered, a refusal (4xx) rolls back everything but sets
- Feature UI lives in `features/`, shared UI in `components/`; imports from `src/` use the `@/` alias
- The React Compiler lint rules are `warn` on purpose; CI fails on lint errors only

## Knowledge

- `bash .ai/hooks/knowledge-lookup.sh frontend/<file>` lists the ADRs, lessons and area notes for a file here.
