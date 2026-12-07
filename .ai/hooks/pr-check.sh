#!/usr/bin/env bash
# PR/MR body check. Usage: pr-check.sh <body-file> <base> <head>
# Fails when: a template heading is missing; an acceptance criterion is left unchecked ("- [ ]");
# an ADR added/superseded in range is not named under
# "## Decisions made"; a Docs-Unchanged reason is not quoted under "## Guard overrides"; a dependency
# file changed while "## New dependencies" is empty. Prints "overrides: N".
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"

[ "$#" -eq 3 ] || die "usage: pr-check.sh <body-file> <base> <head>"
body="$1"; base="$2"; head="$3"
[ -f "$body" ] || die "pr-check: body file $body not found"
cd "$(repo_root)" || exit 1

HEADINGS="Problem|Solution|Acceptance criteria|Manual test steps|Assumptions made without asking|Duplicates / related PRs checked|New dependencies|Decisions made|Guard overrides|Knowledge added"

files="$(changed_files_range "$base" "$head")" || exit 1
mb="$(git merge-base "$base" "$head")" || exit 1

# section <name>: body lines between "## <name>" and the next "## " heading
section() {
  awk -v h="## $1" '/^## /{ s = $0; sub(/[[:space:]\r]+$/, "", s); on = (s == h); next } on' "$body"
}

rc=0
bad() { echo "pr-check: $*" >&2; rc=1; }

oldIFS="$IFS"; IFS='|'
for h in $HEADINGS; do
  grep -qE "^## $h[[:space:]]*\$" "$body" || bad "missing heading '## $h'"
done
IFS="$oldIFS"

# --- every acceptance criterion is met: an unmet or dropped one moves to Assumptions with the reason
unmet="$(section "Acceptance criteria" | grep -E '^[[:space:]]*[-*][[:space:]]+\[[[:space:]]\]' || true)"
[ -z "$unmet" ] || bad "unchecked under '## Acceptance criteria' (meet it, or move it to Assumptions with the reason): $unmet"

# --- ADRs added or superseded in range must be named under Decisions made
decisions="$(section "Decisions made")"
fm_status() { awk 'NR == 1 && $0 != "---" { exit } NR > 1 && $0 == "---" { exit } /^status:/ { sub(/^status:[ \t]*/, ""); sub(/[ \t\r]+$/, ""); print; exit }'; }
while IFS= read -r f; do
  case "$f" in docs/adr/[0-9][0-9][0-9][0-9]-*.md) ;; *) continue ;; esac
  git cat-file -e "$head:$f" 2>/dev/null || continue
  if git cat-file -e "$mb:$f" 2>/dev/null; then
    new="$(git show "$head:$f" | fm_status)" || exit 1
    old="$(git show "$mb:$f" | fm_status)" || exit 1
    [ "$new" = superseded ] && [ "$old" != superseded ] || continue
  fi
  printf '%s\n' "$decisions" | grep -qF -- "${f##*/}" || bad "ADR ${f##*/} not mentioned under '## Decisions made'"
done <<EOT
$files
EOT

# --- Docs-Unchanged overrides must be quoted under Guard overrides
overrides="$(section "Guard overrides")"
log="$(git log --format=%B "$mb..$head")" || exit 1
n=0
while IFS= read -r line; do
  r="$(printf '%s' "$line" | sed -E 's/^Docs-Unchanged:[[:space:]]*//; s/[[:space:]]+$//')"
  n=$((n + 1))
  printf '%s\n' "$overrides" | grep -qF -- "$r" || bad "override reason not quoted under '## Guard overrides': $r"
done <<EOT
$(printf '%s\n' "$log" | grep -E '^Docs-Unchanged:' || true)
EOT
[ -n "$(printf '%s\n' "$log" | grep -E '^Docs-Unchanged:' || true)" ] || n=0
echo "overrides: $n"

# --- dependency files changed => New dependencies must list something
dep=""
while IFS= read -r f; do
  case "${f##*/}" in
    package.json | package-lock.json | pnpm-lock.yaml | yarn.lock | bun.lockb | pyproject.toml | uv.lock | poetry.lock | Pipfile | Pipfile.lock | requirements*.txt | go.mod | go.sum | Cargo.toml | Cargo.lock | Gemfile | Gemfile.lock | composer.json | composer.lock) dep="$dep $f" ;;
  esac
done <<EOT
$files
EOT
if [ -n "$dep" ]; then
  # ponytail: only single-line HTML comments are stripped; multi-line comments count as content
  content="$(section "New dependencies" | sed -E 's/<!--.*-->//' | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//' | grep -vE '^(None|none|-)?$' || true)"
  [ -n "$content" ] || bad "dependency files changed ($dep ) but '## New dependencies' is empty or None"
fi
exit $rc
