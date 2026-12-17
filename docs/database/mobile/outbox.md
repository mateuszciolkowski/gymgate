# outbox

Purpose: One row is one local change waiting to be pushed to the server. Written by the repositories in the same transaction as the data change; processed by the sync engine (`mobile/src/sync/`).

## Columns

- `seq` — primary key, auto-incremented; the push order.
- `op_id` — operation id; the server's idempotency key.
- `type` — operation type (protocol: `backend/src/modules/sync/API.md`).
- `payload` — the full flat wire operation `{ opId, type, at, ...fields }` as JSON.
- `entity` — `workout`, `item`, `set`, `exercise`, `plan`, `gym`, `gymMachine` or `profile`.
- `entity_id` — id of the record the operation concerns.
- `created_at` — when the operation was queued; ISO-8601 UTC text.
- `attempts` — number of push attempts; default 0.
- `last_error` — message from the last failed attempt.
- `state` — `pending` or `rejected`; default `pending`.

## Invariants

- `op_id` is unique (unique index).
- Every local write adds its `outbox` row in the same transaction: repositories.
- Index on `entity` with `entity_id`.

---

<!-- PL -->

# outbox

Cel: Jeden wiersz to jedna lokalna zmiana czekająca na wysłanie do serwera. Zapisują go repozytoria w tej samej transakcji co zmianę danych; przetwarza go silnik synchronizacji (`mobile/src/sync/`).

## Kolumny

- `seq` — klucz główny, automatycznie zwiększany; kolejność wysyłki.
- `op_id` — id operacji; klucz idempotencji po stronie serwera.
- `type` — typ operacji (protokół: `backend/src/modules/sync/API.md`).
- `payload` — pełna płaska operacja w formacie przesyłu `{ opId, type, at, ...fields }` jako JSON.
- `entity` — `workout`, `item`, `set`, `exercise`, `plan`, `gym`, `gymMachine` albo `profile`.
- `entity_id` — id rekordu, którego dotyczy operacja.
- `created_at` — kiedy operacja trafiła do kolejki; tekst ISO-8601 UTC.
- `attempts` — liczba prób wysyłki; domyślnie 0.
- `last_error` — komunikat z ostatniej nieudanej próby.
- `state` — `pending` albo `rejected`; domyślnie `pending`.

## Niezmienniki

- `op_id` jest unikalne (indeks unikalny).
- Każdy lokalny zapis dodaje swój wiersz `outbox` w tej samej transakcji: repozytoria.
- Indeks na `entity` razem z `entity_id`.
