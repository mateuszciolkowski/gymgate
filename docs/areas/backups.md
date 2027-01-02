---
paths: [backend/scripts/nightly-backup.sh, backend/scripts/backup-db-sql.ts, backend/scripts/backup.test.sh, backend/Dockerfile]
owner: "@mateuszciolkowski"
---

# Backups

## How it works

- **Every night:** `npm run backup:nightly` (`backend/scripts/nightly-backup.sh`), a full `pg_dump` sent to a private bucket, copies older than 30 days deleted after a good upload (ADR 184).
- **Before a migration:** `npm run backup:sql`, run by the `backup-guard` hook, into `backend/backups/` on that computer. It leaves out sessions, limits and the sync journal.
- **Proof:** `bash backend/scripts/backup.test.sh` fills every table, makes both and restores them. CI runs it after every backend change.

### Setup, once

1. Make a private bucket, for example in Cloudflare R2: name `gymgate-backups`, jurisdiction EU, no public access. Create an API token that can read and write objects in this bucket only.
2. In Coolify, on the **production** backend, add the environment variables and redeploy:

   | Name | Value |
   |---|---|
   | `BACKUP_REMOTE` | `backup:gymgate-backups` |
   | `RCLONE_CONFIG_BACKUP_TYPE` | `s3` |
   | `RCLONE_CONFIG_BACKUP_PROVIDER` | `Cloudflare` |
   | `RCLONE_CONFIG_BACKUP_ENDPOINT` | the S3 address shown with the token |
   | `RCLONE_CONFIG_BACKUP_ACCESS_KEY_ID` | from the token |
   | `RCLONE_CONFIG_BACKUP_SECRET_ACCESS_KEY` | from the token |
   | `RCLONE_CONFIG_BACKUP_NO_CHECK_BUCKET` | `true` |

3. There, under Scheduled Tasks, add one: command `npm run backup:nightly`, frequency `17 2 * * *`. Run it once by hand: the log says "Backup saved" and the file is in the bucket.
4. Turn on a Coolify notification for a failed scheduled task. Optionally set `BACKUP_PING_URL` to a check that mails when no backup came for a day.

### Restore

Always into a new, empty database first, never over the live one:

```
pg_restore --clean --if-exists --no-owner --file=- gymgate-DATE.dump | sed '/^SET transaction_timeout/d' | psql "NEW_DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction
```

Everything goes in or nothing does. The `sed` drops a setting that `pg_dump` 17 writes and an older server does not know. Look at the numbers of users and workouts, then point the backend at the new database.

## Fragile spots

- `pg_dump` refuses a server newer than itself, and a transaction pooler (port 6543). It uses `DIRECT_URL`; set `BACKUP_DATABASE_URL` when that one does not fit.
- A new table has to be added to `TABLES` or `LEFT_OUT` in `backup-db-sql.ts`, after the tables it points at. The script and CI stop until it is there.
- A dump holds everybody's data and password hashes: never in the repository, an artifact or a chat.

## Where to look

- ADR 184, `docs/lessons/2026-12-15-backup-json-column-unrestorable.md`, `.claude/hooks/backup-guard.sh`

---

<!-- PL -->

# Kopie zapasowe

## Jak to działa

- **Co noc:** `npm run backup:nightly` (`backend/scripts/nightly-backup.sh`), pełny `pg_dump` wysłany do prywatnego bucketu, kopie starsze niż 30 dni kasowane po udanym wysłaniu (ADR 184).
- **Przed migracją:** `npm run backup:sql`, uruchamiany przez hook `backup-guard`, do `backend/backups/` na tym komputerze. Pomija sesje, limity i dziennik synchronizacji.
- **Dowód:** `bash backend/scripts/backup.test.sh` wypełnia każdą tabelę, robi obie kopie i je odtwarza. CI uruchamia go po każdej zmianie backendu.

### Ustawienie, raz

1. Załóż prywatny bucket, na przykład w Cloudflare R2: nazwa `gymgate-backups`, jurysdykcja EU, bez dostępu publicznego. Utwórz token API, który może czytać i zapisywać obiekty tylko w tym buckecie.
2. W Coolify, przy **produkcyjnym** backendzie, dodaj zmienne środowiskowe i wdróż ponownie:

   | Nazwa | Wartość |
   |---|---|
   | `BACKUP_REMOTE` | `backup:gymgate-backups` |
   | `RCLONE_CONFIG_BACKUP_TYPE` | `s3` |
   | `RCLONE_CONFIG_BACKUP_PROVIDER` | `Cloudflare` |
   | `RCLONE_CONFIG_BACKUP_ENDPOINT` | adres S3 pokazany przy tokenie |
   | `RCLONE_CONFIG_BACKUP_ACCESS_KEY_ID` | z tokenu |
   | `RCLONE_CONFIG_BACKUP_SECRET_ACCESS_KEY` | z tokenu |
   | `RCLONE_CONFIG_BACKUP_NO_CHECK_BUCKET` | `true` |

3. Tam samo, w Scheduled Tasks, dodaj zadanie: polecenie `npm run backup:nightly`, częstotliwość `17 2 * * *`. Uruchom je raz ręcznie: w logu jest „Backup saved”, a plik leży w buckecie.
4. Włącz w Coolify powiadomienie o nieudanym zadaniu. Opcjonalnie ustaw `BACKUP_PING_URL` na usługę, która wyśle maila, gdy przez dobę nie przyszła kopia.

### Odtwarzanie

Zawsze najpierw do nowej, pustej bazy, nigdy na działającą:

```
pg_restore --clean --if-exists --no-owner --file=- gymgate-DATE.dump | sed '/^SET transaction_timeout/d' | psql "NEW_DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction
```

Wchodzi wszystko albo nic. `sed` usuwa ustawienie, które zapisuje `pg_dump` 17, a którego nie zna starszy serwer. Sprawdź liczbę użytkowników i treningów, a potem wskaż backendowi nową bazę.

## Kruche miejsca

- `pg_dump` odmawia serwerowi nowszemu od siebie i połączeniu przez pulę transakcyjną (port 6543). Używa `DIRECT_URL`; ustaw `BACKUP_DATABASE_URL`, gdy ten adres nie pasuje.
- Nową tabelę trzeba dopisać do `TABLES` albo `LEFT_OUT` w `backup-db-sql.ts`, po tabelach, na które wskazuje. Skrypt i CI zatrzymują się, dopóki jej tam nie ma.
- Zrzut zawiera dane wszystkich i skróty haseł: nigdy do repozytorium, artefaktu ani czatu.

## Gdzie szukać

- ADR 184, `docs/lessons/2026-12-15-backup-json-column-unrestorable.md`, `.claude/hooks/backup-guard.sh`
