---
paths: [backend/scripts/nightly-backup.sh, backend/scripts/backup-db-sql.ts, backend/scripts/backup.test.sh, backend/Dockerfile]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-02
---

# ADR 184 — A Full Dump Every Night, Kept Outside the Server

## Context

The only backups were SQL files made by hand or by the `backup-guard` hook before a migration, on the computer that ran the command. Weeks could pass without one, and the script listed its tables by hand: machine photos, ready machines and workout links were missing. The owner chose a full copy every night in a private place, a restore test, and copies kept for 30 days with the newest one always kept (2027-01-02).

## Decision

1. `npm run backup:nightly` makes one `pg_dump` of the `public` schema (one snapshot, compressed), checks that it can be read, uploads it with `rclone` and only then deletes copies older than 30 days. So the newest copy stays however long the backups have been failing.
2. Coolify runs it as a scheduled task in the production backend's container. Nothing in the repository schedules it, and the server without `BACKUP_REMOTE` refuses to run it.
3. The place is a private bucket the owner sets up. Any storage `rclone` knows works; only environment variables change.
4. CI fills every table of a database, makes both backups and restores them, comparing every row.
5. The SQL file before a migration stays, because it needs only Node. It now takes one snapshot, covers every table with data and stops when it meets a table it does not know.

## Alternatives

- A GitHub Actions schedule: the repository is public, so its artifacts are too, and the database address would have to be a GitHub secret.
- The database provider's own backups: on the same account as the database, so one lost account takes both.

## Consequences

- The image carries `postgresql17-client` and `rclone`. `pg_dump` must not be older than the server: raise it before moving the database to PostgreSQL 18.
- The storage provider processes personal data, so it goes into the privacy policy when the owner picks it.
- Setup and restore: [docs/areas/backups.md](../areas/backups.md).

---

<!-- PL -->

# ADR 184 — Pełny zrzut co noc, trzymany poza serwerem

## Kontekst

Jedynymi kopiami były pliki SQL robione ręcznie albo przez hook `backup-guard` przed migracją, na komputerze, na którym szło polecenie. Mogły minąć tygodnie bez kopii, a skrypt miał listę tabel wpisaną ręcznie: brakowało zdjęć maszyn, gotowych maszyn i linków do treningów. Właściciel wybrał pełną kopię co noc w prywatnym miejscu, test odtworzenia i trzymanie kopii przez 30 dni, przy czym najnowsza zostaje zawsze (2027-01-02).

## Decyzja

1. `npm run backup:nightly` robi jeden `pg_dump` schematu `public` (jeden moment w czasie, skompresowany), sprawdza, czy da się go odczytać, wysyła go przez `rclone` i dopiero wtedy kasuje kopie starsze niż 30 dni. Najnowsza kopia zostaje więc niezależnie od tego, jak długo kopie się nie udają.
2. Uruchamia to Coolify jako zaplanowane zadanie w kontenerze produkcyjnego backendu. W repozytorium nic tego nie planuje, a serwer bez `BACKUP_REMOTE` odmawia.
3. Miejscem jest prywatny bucket zakładany przez właściciela. Działa każdy magazyn, który zna `rclone`; zmieniają się tylko zmienne środowiskowe.
4. CI wypełnia każdą tabelę bazy, robi obie kopie i odtwarza je, porównując każdy wiersz.
5. Plik SQL przed migracją zostaje, bo potrzebuje tylko Node. Teraz czyta jeden moment w czasie, obejmuje każdą tabelę z danymi i zatrzymuje się, gdy trafi na nieznaną.

## Alternatywy

- Harmonogram GitHub Actions: repozytorium jest publiczne, więc jego artefakty też, a adres bazy musiałby być sekretem GitHuba.
- Własne kopie dostawcy bazy: na tym samym koncie co baza, więc utrata konta zabiera jedno i drugie.

## Konsekwencje

- Obraz zawiera `postgresql17-client` i `rclone`. `pg_dump` nie może być starszy niż serwer: podnieś go przed przejściem bazy na PostgreSQL 18.
- Dostawca magazynu przetwarza dane osobowe, więc trafi do polityki prywatności, gdy właściciel go wybierze.
- Ustawienie i odtwarzanie: [docs/areas/backups.md](../areas/backups.md).
