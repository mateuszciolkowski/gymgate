#!/usr/bin/env bash
# Proves both backups by restoring them: the nightly dump (nightly-backup.sh) and the SQL file made before a migration
# (backup-db-sql.ts). Needs pg_dump, psql, rclone and TEST_DATABASE_URL on localhost; it makes and drops its own databases.
set -euo pipefail
cd "$(dirname "$0")/.."
base=${TEST_DATABASE_URL:?}
case "$base" in *@localhost:*|*@127.0.0.1:*) ;; *) echo "Only a database on localhost" >&2; exit 1 ;; esac
server=${base%/*}
tmp=$(mktemp -d)
q() { psql "$server/$1" -v ON_ERROR_STOP=1 -qAt "${@:2}"; }
drop() { for db in backup_src_test backup_dump_test backup_sql_test; do q postgres -c "DROP DATABASE IF EXISTS $db WITH (FORCE)" 2>/dev/null; done; }
trap 'drop; rm -rf "$tmp"' EXIT
fail() { echo "FAIL: $1" >&2; exit 1; }
migrate() { DATABASE_URL="$server/$1" DIRECT_URL="$server/$1" npx prisma migrate deploy > /dev/null; }

drop
for db in backup_src_test backup_dump_test backup_sql_test; do q postgres -c "CREATE DATABASE $db"; done
migrate backup_src_test

# One row in every table, made from the catalogue, so a new table is covered by itself. Every text is the same, so the
# foreign keys match.
q backup_src_test <<'SQL'
SET session_replication_role = replica;
DO $do$
DECLARE t record; cols text; vals text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' LOOP
    EXECUTE format('DELETE FROM %I', t.tablename);
    SELECT string_agg(quote_ident(column_name), ','), string_agg(CASE
        WHEN data_type = 'ARRAY' THEN $$'{}'$$
        WHEN data_type IN ('json', 'jsonb') THEN $$'[]'$$
        WHEN data_type = 'boolean' THEN 'true'
        WHEN data_type LIKE 'timestamp%' OR data_type = 'date' THEN $$'2027-01-02 03:04:05.678'$$
        WHEN data_type IN ('integer', 'bigint', 'smallint', 'numeric', 'double precision', 'real') THEN '1'
        WHEN data_type = 'USER-DEFINED' THEN format('(enum_range(NULL::%I))[1]', udt_name)
        ELSE $$'it''s "ż" \ 1'$$ END, ',')
      INTO cols, vals FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = t.tablename AND is_generated = 'NEVER';
    EXECUTE format('INSERT INTO %I (%s) VALUES (%s)', t.tablename, cols, vals);
  END LOOP;
END $do$;
SQL

same() { # database, tables left out of the comparison
  for t in $(q backup_src_test -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1"); do
    [[ " $2 " == *" $t "* || ( -n "$2" && $t == _* ) ]] && continue
    sum="SELECT count(*) || md5(string_agg(to_jsonb(t)::text, '' ORDER BY to_jsonb(t)::text)) FROM \"$t\" t"
    [ "$(q "$1" -c "$sum")" = "$(q backup_src_test -c "$sum")" ] || fail "$t differs in $1"
  done
}

# The nightly dump: a foreign file and a young copy stay, an old copy goes.
remote="$tmp/remote"; mkdir "$remote"
touch -d '31 days ago' "$remote/gymgate-old.dump" "$remote/other.txt"; touch -d '29 days ago' "$remote/gymgate-young.dump"
DIRECT_URL="$server/backup_src_test?schema=public" BACKUP_REMOTE="$remote" sh scripts/nightly-backup.sh
[ ! -e "$remote/gymgate-old.dump" ] && [ -e "$remote/gymgate-young.dump" ] && [ -e "$remote/other.txt" ] || fail "wrong copies deleted"
# As in docs/areas/backups.md. A pg_dump newer than the server writes a setting the server does not know, hence the sed.
pg_restore --clean --if-exists --no-owner --file=- "$remote"/gymgate-20*.dump | sed '/^SET transaction_timeout/d' | q backup_dump_test --single-transaction > /dev/null
same backup_dump_test ""
triggers="SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal"
[ "$(q backup_dump_test -c "$triggers")" = "$(q backup_src_test -c "$triggers")" ] || fail "triggers are missing"

# A failed dump deletes nothing and is an error.
touch -d '31 days ago' "$remote/gymgate-old.dump"
DIRECT_URL="$server/no_such_database" BACKUP_REMOTE="$remote" sh scripts/nightly-backup.sh 2>/dev/null && fail "a failed dump passed as a backup"
[ -e "$remote/gymgate-old.dump" ] || fail "a failed backup deleted an old copy"

# The SQL file goes into a schema made by the migrations.
migrate backup_sql_test
DATABASE_URL="$server/backup_src_test" DIRECT_URL="$server/backup_src_test" BACKUP_DIR="$tmp/sql" npx tsx scripts/backup-db-sql.ts > /dev/null
for t in $(q backup_sql_test -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT LIKE '\\_%'"); do q backup_sql_test -c "TRUNCATE \"$t\" CASCADE"; done
q backup_sql_test -f "$tmp"/sql/*.sql
q backup_sql_test -c 'ALTER TABLE "exercises" DROP COLUMN IF EXISTS "videoUrl"'
same backup_sql_test "auth_tokens refresh_tokens rate_limit_hits sync_changes sync_operations"

# A new table nobody added to the SQL backup stops it.
q backup_src_test -c "CREATE TABLE forgotten (id int)"
DATABASE_URL="$server/backup_src_test" DIRECT_URL="$server/backup_src_test" BACKUP_DIR="$tmp/sql" npx tsx scripts/backup-db-sql.ts > /dev/null 2>&1 && fail "a table outside the backup was not noticed"
echo "Both backups restore"
