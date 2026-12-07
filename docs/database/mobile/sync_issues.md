# sync_issues

Purpose: One row is one operation the server rejected, kept so the user can fix it and send it again. Written by the sync engine.

## Columns

- `id` — primary key, auto-incremented.
- `op_id` — id of the rejected operation.
- `type` — operation type.
- `entity` — kind of record the operation concerned.
- `entity_id` — id of that record.
- `payload` — the rejected operation as flat wire JSON.
- `code` — error code from the server, when it sent one.
- `error` — error message.
- `current` — the server-side row at the time of rejection as JSON, or NULL.
- `status` — `open` or `resolved`; default `open`.
- `created_at` — when the issue was recorded; ISO-8601 UTC text.

## Invariants

- The table has no unique index besides the primary key.

---

<!-- PL -->

# sync_issues

Cel: Jeden wiersz to jedna operacja odrzucona przez serwer, zachowana po to, żeby użytkownik mógł ją poprawić i wysłać ponownie. Zapisuje go silnik synchronizacji.

## Kolumny

- `id` — klucz główny, automatycznie zwiększany.
- `op_id` — id odrzuconej operacji.
- `type` — typ operacji.
- `entity` — rodzaj rekordu, którego dotyczyła operacja.
- `entity_id` — id tego rekordu.
- `payload` — odrzucona operacja jako płaski JSON w formacie przesyłu.
- `code` — kod błędu z serwera, jeśli go przysłał.
- `error` — komunikat błędu.
- `current` — wiersz po stronie serwera w chwili odrzucenia jako JSON albo NULL.
- `status` — `open` albo `resolved`; domyślnie `open`.
- `created_at` — kiedy problem został zapisany; tekst ISO-8601 UTC.

## Niezmienniki

- Tabela nie ma indeksu unikalnego poza kluczem głównym.
