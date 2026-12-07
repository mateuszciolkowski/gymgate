# sync_changes

Purpose: One row is one entry of the change journal that the native app reads through `GET /api/sync/pull`. Rows are written only by PostgreSQL triggers (migration `add_sync_changes`); application code reads and purges them.

## Columns

- `seq` — primary key, auto-incremented `BigInt`; the order of the journal.
- `txid` — id of the database transaction that made the change (`pg_current_xact_id()`).
- `scopeUserId` — the user who may see the change; NULL means the change is visible to all users.
- `entity` — kind of record that changed.
- `entityId` — id of the changed record.
- `createdAt` — when the change was logged.

## Invariants

- Append-only and written by triggers; application code never inserts or updates rows.
- A new synced table or column needs its own trigger, support in `GET /api/sync/pull` and the local schema in `mobile/src/db/`.
- Rows older than 90 days are deleted by the retention job; a client whose cursor is older does a full resync: application code.
- Indexes: `scopeUserId` with `txid` and `seq`; `createdAt`.

---

<!-- PL -->

# sync_changes

Cel: Jeden wiersz to jeden wpis dziennika zmian, który aplikacja natywna czyta przez `GET /api/sync/pull`. Wiersze dopisują wyłącznie wyzwalacze PostgreSQL (migracja `add_sync_changes`); kod aplikacji je czyta i czyści.

## Kolumny

- `seq` — klucz główny, automatycznie zwiększany `BigInt`; kolejność dziennika.
- `txid` — id transakcji bazy, która wprowadziła zmianę (`pg_current_xact_id()`).
- `scopeUserId` — użytkownik, który może zobaczyć zmianę; NULL oznacza zmianę widoczną dla wszystkich użytkowników.
- `entity` — rodzaj rekordu, który się zmienił.
- `entityId` — id zmienionego rekordu.
- `createdAt` — kiedy zmiana została zapisana.

## Niezmienniki

- Tylko dopisywanie, wyłącznie przez wyzwalacze; kod aplikacji nigdy nie dodaje ani nie zmienia wierszy.
- Nowa synchronizowana tabela albo kolumna wymaga własnego wyzwalacza, obsługi w `GET /api/sync/pull` i lokalnego schematu w `mobile/src/db/`.
- Wiersze starsze niż 90 dni usuwa zadanie retencji; klient ze starszym kursorem robi pełną ponowną synchronizację: kod aplikacji.
- Indeksy: `scopeUserId` razem z `txid` i `seq`; `createdAt`.
