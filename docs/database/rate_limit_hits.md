# rate_limit_hits

Purpose: One row is the shared hit counter of one rate-limiter key (for example `auth:<IP>` or `email:<address>`). Written by the auth rate limiters (`backend/src/common/middleware/postgresRateLimitStore.ts`) so limits hold across all serverless instances (#344).

## Columns

- `key` — primary key: limiter prefix (`auth:` or `email:`) plus the client key (IP address or lower-cased e-mail).
- `hits` — number of requests counted in the current window.
- `resetAt` — end of the current window; once it has passed, the next hit restarts the counter at 1.

## Invariants

- One row per `key` (primary key); every hit is a single atomic upsert (`INSERT ... ON CONFLICT DO UPDATE`).
- Expired rows are harmless (they restart on the next hit); the store deletes rows expired for over an hour occasionally, no cron.
- Index on `resetAt` for the cleanup.
- Fail open: when the table is unreachable the request is allowed (`passOnStoreError`).
- Not synced to clients: no trigger, not part of `GET /api/sync/pull`, no local table in the app.

---

<!-- PL -->

# rate_limit_hits

Cel: Jeden wiersz to wspólny licznik trafień jednego klucza limitera (np. `auth:<IP>` albo `email:<address>`). Zapisują go limitery auth (`backend/src/common/middleware/postgresRateLimitStore.ts`), żeby limity działały we wszystkich instancjach serverless (#344).

## Kolumny

- `key` — klucz główny: prefiks limitera (`auth:` albo `email:`) plus klucz klienta (adres IP albo e-mail małymi literami).
- `hits` — liczba żądań zliczonych w bieżącym oknie.
- `resetAt` — koniec bieżącego okna; po jego upływie następne trafienie zaczyna licznik od 1.

## Niezmienniki

- Jeden wiersz na `key` (klucz główny); każde trafienie to jeden atomowy upsert (`INSERT ... ON CONFLICT DO UPDATE`).
- Wygasłe wiersze są nieszkodliwe (restartują się przy następnym trafieniu); store od czasu do czasu usuwa wiersze wygasłe ponad godzinę temu, bez crona.
- Indeks na `resetAt` na potrzeby czyszczenia.
- Fail open: gdy tabela jest niedostępna, żądanie jest przepuszczane (`passOnStoreError`).
- Nie jest synchronizowana z klientami: brak wyzwalacza, nie wchodzi w `GET /api/sync/pull`, brak lokalnej tabeli w aplikacji.
