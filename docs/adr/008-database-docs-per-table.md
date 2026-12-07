---
paths: [backend/prisma/**, mobile/src/db/schema.ts, docs/database/**, docs/modules/database.md]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-07
---

# ADR-008 – One Doc per Table, Checked Against the Schema

## Context

`docs/modules/database.md` described the schema by hand. In December 2026 it listed 8 of the 16 tables and had last changed in May. ADR-007 kept that file and only added a co-change rule, which checks that the file changes with the schema, not that it is complete. The local SQLite schema of the native app was not documented at all.

## Decision

- `docs/database/` holds an index and one file per server table; `docs/database/mobile/` holds the same for the local schema of the native app. The format is in the `database-docs` skill.
- A test in each component compares the docs with the schema: `backend/src/docs/database-docs.test.ts` (Prisma) and `mobile/src/db/databaseDocs.test.ts` (Drizzle). A table or column that is missing from the docs, or documented but gone, fails the test suite and CI.
- The doc guard asks for `docs/database` when `backend/prisma/schema.prisma` or a migration changes, and for `docs/database/mobile` when `mobile/src/db/schema.ts` changes.
- `docs/modules/database.md` keeps the connection, migration and local-mode notes and links to `docs/database/` for the tables.

This supersedes one point of ADR-007: entity docs are installed now.

## Alternative considered

Filling in `docs/modules/database.md` and keeping only the co-change rule. Rejected: the same drift would come back, because nothing compares that file with the schema.

## Consequences

- A schema change without its doc fails locally and in CI, in both components.
- There are 27 small table docs to keep current, each in two languages (ADR-009).
- **Guardrail:** the two sync tests and the rules in `.ai/guards.txt`.

---

<!-- PL -->

# ADR-008 – Jeden dokument na tabelę, sprawdzany względem schematu

## Kontekst

`docs/modules/database.md` opisywał schemat ręcznie. W grudniu 2026 wymieniał 8 z 16 tabel, a ostatnia zmiana była w maju. ADR-007 zostawił ten plik i dodał tylko regułę współzmiany, która sprawdza, że plik zmienia się razem ze schematem, a nie że jest kompletny. Lokalny schemat SQLite aplikacji natywnej nie był opisany wcale.

## Decyzja

- `docs/database/` zawiera indeks i jeden plik na tabelę serwera; `docs/database/mobile/` zawiera to samo dla lokalnego schematu aplikacji natywnej. Format jest w skillu `database-docs`.
- Test w każdym komponencie porównuje dokumentację ze schematem: `backend/src/docs/database-docs.test.ts` (Prisma) i `mobile/src/db/databaseDocs.test.ts` (Drizzle). Tabela albo kolumna, której brakuje w dokumentacji, albo która jest opisana, choć już nie istnieje, wywraca zestaw testów i CI.
- Doc guard wymaga `docs/database`, gdy zmienia się `backend/prisma/schema.prisma` albo migracja, oraz `docs/database/mobile`, gdy zmienia się `mobile/src/db/schema.ts`.
- `docs/modules/database.md` zachowuje notatki o połączeniu, migracjach i trybie lokalnym, a po tabele odsyła do `docs/database/`.

To zastępuje jeden punkt ADR-007: dokumentacja encji jest teraz zainstalowana.

## Rozważona alternatywa

Uzupełnienie `docs/modules/database.md` i pozostanie przy samej regule współzmiany. Odrzucone: ten sam rozjazd by wrócił, bo nic nie porównuje tego pliku ze schematem.

## Konsekwencje

- Zmiana schematu bez dokumentacji nie przechodzi lokalnie ani w CI, w obu komponentach.
- Jest 27 małych opisów tabel do utrzymywania, każdy w dwóch językach (ADR-009).
- **Zabezpieczenie:** dwa testy zgodności i reguły w `.ai/guards.txt`.
