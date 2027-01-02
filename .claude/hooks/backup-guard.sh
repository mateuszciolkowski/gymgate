#!/usr/bin/env bash
# PreToolUse(Bash) guard: dev and prod share ONE database (owner's real training data). Before a command that
# changes it (merging a PR with a migration, migrate/seed/reset/backfill commands) this hook makes a backup by
# itself, unless one younger than FRESH_MIN minutes exists. No backup = the command is blocked.
# The database URL lives in backend/.env.backup (gitignored): BACKUP_DATABASE_URL=postgresql://...
# Test: bash .claude/hooks/backup-guard.test.sh
FRESH_MIN=${BACKUP_GUARD_FRESH_MIN:-30}
cmd=$(jq -r '.tool_input.command // ""')
root="${CLAUDE_PROJECT_DIR:-.}"
cd "$root" || exit 0

reason=""
# Look only at the start of each command in a chain (after env assignments, npx and the rtk wrapper), never inside echo or a message.
schema='^backend/prisma/(migrations/|schema\.prisma)'
while IFS= read -r seg; do
  # Explicit local database: only a DATABASE_URL assignment pointing at localhost exempts the segment.
  grep -qE '(^|[[:space:]])(DATABASE_URL|DIRECT_URL)=[^ ]*(localhost|127\.0\.0\.1)' <<<"$seg" && continue
  seg=$(sed -E 's/^[[:space:]]+//; s/^([A-Z_][A-Z0-9_]*=[^ ]* +)+//; s/^npx +//; s/^rtk +(proxy +)?//' <<<"$seg")
  if [[ $seg =~ ^gh\ +pr\ +merge ]]; then
    # The PR: a number or URL anywhere in the arguments, else the first non-flag word (a branch), else the current branch.
    n=$(grep -oE '(^| )([0-9]+|https?://[^ ]+/pull/[0-9]+)( |$)' <<<"${seg#gh*merge}" | head -1 | tr -d ' ')
    [ -z "$n" ] && n=$(tr ' ' '\n' <<<"${seg#gh*merge}" | grep -vE '^(-|$)' | head -1)
    if [ -n "${BACKUP_GUARD_PR_FILES+x}" ]; then files=$BACKUP_GUARD_PR_FILES
    elif ! files=$(${BACKUP_GUARD_GH:-gh} pr view $n --json files -q '.files[].path' 2>/dev/null); then
      files="backend/prisma/schema.prisma" # unknown file list: assume it changes the schema
    fi
    grep -qE "$schema" <<<"$files" && reason="merge of a PR that changes the database schema (or whose files could not be listed)"
  elif [[ $seg =~ ^gh\ +api\  && $seg =~ PUT && $seg =~ repos/([^/\ ]+/[^/\ ]+/pulls/[0-9]+)/merge ]]; then
    # The same merge through the REST API, the only way where `gh pr` is refused.
    pr=${BASH_REMATCH[1]}
    if [ -n "${BACKUP_GUARD_PR_FILES+x}" ]; then files=$BACKUP_GUARD_PR_FILES
    elif ! files=$(${BACKUP_GUARD_GH:-gh} api --paginate "repos/$pr/files?per_page=100" -q '.[].filename' 2>/dev/null); then
      files="backend/prisma/schema.prisma"
    fi
    grep -qE "$schema" <<<"$files" && reason="merge of a PR that changes the database schema (or whose files could not be listed)"
  elif [[ $seg =~ ^git\ +push\ .*(:|\ )main([[:space:]]|$) ]]; then
    # A direct push to main (the production backend) that carries schema changes it does not have yet.
    remote=$(awk '{print $3}' <<<"$seg")
    files=${BACKUP_GUARD_PR_FILES-$(git diff --name-only "$remote/main" HEAD 2>/dev/null || echo backend/prisma/schema.prisma)}
    grep -qE "$schema" <<<"$files" && reason="push to main that changes the database schema"
  elif grep -qE '^(prisma +(migrate +(deploy|reset|dev|resolve)|db +(push|execute|seed))|npm +run( +--prefix +[^ ]+)? +(prisma:(deploy|migrate)|seed(:plans)?|start:(prod|railway))( |$)|make( +-C +[^ ]+)? +(migrate|migrate-dev|migrate-reset|seed|docker-migrate|docker-seed)( |$)|tsx +[^ ]*(prisma/seed|scripts/[^ ]*(seed|backfill|restore|import|add-builtin)))' <<<"$seg"; then
    reason="command that writes to the database"
  fi
done < <(sed -E 's/(&&|\|\||;|\|)/\n/g' <<<"$cmd")
[ -z "$reason" ] && exit 0

dir=backend/backups
fresh=$(find "$dir" -maxdepth 1 -name 'shared_backup_*.sql' -size +1k -mmin -"$FRESH_MIN" 2>/dev/null | head -1)
if [ -n "$fresh" ]; then
  jq -n --arg m "backup-guard: $reason; fresh backup already there: $fresh" \
    '{hookSpecificOutput:{hookEventName:"PreToolUse",additionalContext:$m}}'
  exit 0
fi

if [ ! -f backend/.env.backup ]; then
  echo "backup-guard: $reason, and there is no backup of the shared database from the last $FRESH_MIN min. Create backend/.env.backup with BACKUP_DATABASE_URL=<shared database URL> (the owner does it), then retry." >&2
  exit 2
fi

[ -n "${BACKUP_GUARD_DRY:-}" ] && { echo "backup-guard: would back up ($reason)" >&2; exit 2; }
url=$(sed -n 's/^BACKUP_DATABASE_URL=//p' backend/.env.backup | head -1)
log=$(cd backend && DATABASE_URL="$url" DIRECT_URL="$url" BACKUP_PREFIX=shared_backup npx tsx scripts/backup-db-sql.ts 2>&1)
file=$(grep -oE "$PWD/$dir/shared_backup_[^ ]+\.sql" <<<"$log" | head -1)
if [ -z "$file" ] || [ ! -s "$file" ]; then
  echo "backup-guard: $reason; the automatic backup FAILED, so the command is blocked:" >&2
  sed -E 's#postgres(ql)?://[^ ]+#<url>#g' <<<"$log" | grep -vE '^ +at ' | tail -5 >&2
  exit 2
fi
jq -n --arg m "backup-guard: $reason; backup made before it: $file ($(grep -c '^INSERT' "$file") rows)" \
  '{hookSpecificOutput:{hookEventName:"PreToolUse",additionalContext:$m}}'
