#!/bin/sh
# Nightly full backup of the database (ADR 184, docs/areas/backups.md). Coolify runs it in the production backend's
# container as a scheduled task: `npm run backup:nightly`.
#   BACKUP_REMOTE        where the copies go, an rclone path ("backup:gymgate-backups"); the login is in RCLONE_CONFIG_BACKUP_*
#   BACKUP_DATABASE_URL  optional, instead of DIRECT_URL / DATABASE_URL (pg_dump needs a direct or session connection)
#   BACKUP_PING_URL      optional, opened after a good backup, so a service can mail when it stops coming
#   BACKUP_KEEP_DAYS     optional, 30
# Test: bash backend/scripts/backup.test.sh
set -eu

: "${BACKUP_REMOTE:?is not set, so there is nowhere to put the backup}"
url=${BACKUP_DATABASE_URL:-${DIRECT_URL:-${DATABASE_URL:?no database address}}}
# Prisma's own parameters (?pgbouncer=true&schema=public) are unknown to pg_dump.
url=${url%%\?*}

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
file="gymgate-$(date -u +%Y-%m-%dT%H-%M-%SZ).dump"

# One snapshot of everything: tables, triggers, migrations. The custom format is compressed.
pg_dump --dbname="$url" --schema=public --format=custom --no-owner --no-privileges --file="$dir/$file"
# A dump that cannot be read back, or without the users, is no backup.
pg_restore --list "$dir/$file" > "$dir/list"
grep -q 'TABLE DATA public users' "$dir/list"

# rclone compares the checksum after the upload and fails when it differs.
rclone copyto "$dir/$file" "$BACKUP_REMOTE/$file"
echo "Backup saved: $file ($(wc -c < "$dir/$file") bytes)"

# Only after a good upload, so the newest copy always stays, also when the backups stop for months.
rclone delete --min-age "${BACKUP_KEEP_DAYS:-30}d" --include 'gymgate-*.dump' "$BACKUP_REMOTE"

[ -z "${BACKUP_PING_URL:-}" ] || wget -q -T 20 -O /dev/null "$BACKUP_PING_URL" || echo "Backup is fine, but the ping failed" >&2
