# sync_state

Purpose: A single row with the state of synchronisation. Written by the sync engine.

## Columns

- `id` — primary key; always 1.
- `cursor` — position in the server journal after the last pull; NULL before the first one.
- `initial_pull_at` — set when the first full pull finished.
- `clock_offset_ms` — server time minus device time in milliseconds, from the last server response; default 0.
- `last_sync_at` — time of the last sync.
- `last_issued_at_ms` — epoch milliseconds of the last timestamp the clock handed out; the next one is always later (`mobile/src/sync/clock.ts`).

## Invariants

- The table holds exactly one row: application code.

---

<!-- PL -->

# sync_state

Cel: Pojedynczy wiersz ze stanem synchronizacji. Zapisuje go silnik synchronizacji.

## Kolumny

- `id` — klucz główny; zawsze 1.
- `cursor` — pozycja w dzienniku serwera po ostatnim pullu; NULL przed pierwszym.
- `initial_pull_at` — ustawiane, gdy zakończył się pierwszy pełny pull.
- `clock_offset_ms` — czas serwera minus czas urządzenia w milisekundach, z ostatniej odpowiedzi serwera; domyślnie 0.
- `last_sync_at` — czas ostatniej synchronizacji.
- `last_issued_at_ms` — milisekundy epoki ostatniego znacznika czasu wydanego przez zegar; następny jest zawsze późniejszy (`mobile/src/sync/clock.ts`).

## Niezmienniki

- Tabela trzyma dokładnie jeden wiersz: kod aplikacji.
