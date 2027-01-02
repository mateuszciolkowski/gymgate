#!/usr/bin/env bash
# Which commands make backup-guard.sh back up the shared database (exit 2 in dry run) and which pass (exit 0).
hook="$(dirname "$0")/backup-guard.sh"
fail=0
check() { # expected-exit pr-files command
  out=$(jq -n --arg c "$3" '{tool_input:{command:$c}}' | BACKUP_GUARD_DRY=1 BACKUP_GUARD_FRESH_MIN=0 BACKUP_GUARD_PR_FILES="$2" bash "$hook" 2>/dev/null >/dev/null; echo $?)
  [ "$out" = "$1" ] || { echo "FAIL ($out, want $1): $3"; fail=1; }
}
check_gh() { # expected-exit fake-gh command: the PR file list comes from a stand-in for gh
  out=$(jq -n --arg c "$3" '{tool_input:{command:$c}}' | BACKUP_GUARD_DRY=1 BACKUP_GUARD_FRESH_MIN=0 BACKUP_GUARD_GH="$2" bash "$hook" 2>/dev/null >/dev/null; echo $?)
  [ "$out" = "$1" ] || { echo "FAIL ($out, want $1): $3 [gh=$2]"; fail=1; }
}
mig="backend/prisma/migrations/2026_x/migration.sql"
check 2 "$mig" "gh pr merge 246 --merge"
check 2 "$mig" "rtk proxy gh pr merge 421 --merge" # the rtk wrapper must not hide a merge
check 2 "$mig" "rtk gh pr merge 421"
check 2 "backend/prisma/schema.prisma" "gh pr merge 7"
check 0 "frontend/src/App.tsx" "gh pr merge 7 --merge"
check 2 "$mig" "gh api -X PUT repos/o/r/pulls/7/merge -f merge_method=merge -f sha=abc"
check 2 "$mig" "gh api repos/o/r/pulls/7/merge --method PUT"
check 0 "frontend/src/App.tsx" "gh api -X PUT repos/o/r/pulls/7/merge"
check 0 "$mig" "gh api repos/o/r/pulls/7/merge"
check_gh 2 false "gh api -X PUT repos/o/r/pulls/7/merge"
check 2 "" "npx prisma migrate deploy"
check 2 "" "cd backend && npm run prisma:deploy"
check 2 "" "npm run --prefix backend seed"
check 2 "" "npm run seed:plans"
check 2 "" "make -C backend migrate-reset"
check 2 "" "npx tsx scripts/backfillExerciseStats.ts"
check 2 "" "npx tsx scripts/add-builtin-content.ts --commit"
check 2 "" "npx prisma db push"
check 0 "" "DATABASE_URL=postgresql://postgres:postgres@localhost:5433/gymgate_local npx prisma migrate deploy"
check 0 "" "make -C backend local-migrate"
check 0 "" "npm run seed:local"
check 0 "" "npm run test:integration"
check 0 "" "grep -rn seed backend/prisma"
check 0 "" "git commit -m 'feat: seed data docs'"
check 0 "" "npm run backup:sql"
check 0 "$mig" "echo '{\"command\":\"gh pr merge 1\"}' | bash hook.sh"
check 2 "" "cd backend && DATABASE_URL=x npx prisma migrate deploy"
check 0 "" "cd backend && DATABASE_URL=postgresql://u@localhost:5433/db npx prisma migrate deploy"
check 2 "$mig" "gh pr merge --squash 291"
check 2 "$mig" "gh pr merge https://github.com/o/r/pull/291 --merge"
check 2 "$mig" "gh pr merge 291 --body 'tested on localhost'"
check 0 "frontend/src/App.tsx" "gh pr merge --squash 291"
check 2 "$mig" "git push origin main"
check 2 "$mig" "git push origin dev:main"
check 0 "frontend/src/App.tsx" "git push origin main"
check 0 "$mig" "git push origin claude/x"
check 2 "" "npx prisma migrate deploy # not localhost"
check_gh 2 false "gh pr merge 291 --merge"
check_gh 0 echo "gh pr merge 291 --merge" # gh answers with no schema file
[ $fail = 0 ] && echo "backup-guard: all cases pass"
exit $fail
