#!/usr/bin/env bash
# Entry-point budgets (token cost): root AGENTS.md <= 80 lines, other AGENTS.md <= 40, any CLAUDE.md <= 20,
# all AGENTS.md together <= 32768 bytes (Codex limit). Warns (exit 0) on emphasis caps. Usage: entrypoint-budget.sh
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
[ "$#" -eq 0 ] || die "usage: entrypoint-budget.sh"
cd "$(repo_root)" || exit 1
export LC_ALL=C

files="$(git -c core.quotepath=off ls-files -co --exclude-standard -- AGENTS.md '*/AGENTS.md' CLAUDE.md '*/CLAUDE.md')" || exit 1
rc=0 total=0
while IFS= read -r f; do
  [ -f "$f" ] || continue
  case "$f" in
    AGENTS.md) max=80 ;;
    */AGENTS.md) max=40 ;;
    *) max=20 ;;
  esac
  n="$(awk 'END { print NR }' "$f")"
  if [ "$n" -gt "$max" ]; then
    echo "entrypoint-budget: $f: $n lines (max $max) — move detail to docs/ and link it" >&2
    rc=1
  fi
  case "$f" in *AGENTS.md) total=$((total + $(wc -c < "$f"))) ;; esac
  grep -nE '(^|[^[:alnum:]_])(IMPORTANT|MUST)([^[:alnum:]_]|$)|(^|[^[:alnum:]_])[A-Z]{2,}([[:space:]]+[A-Z]{2,}){2}([^[:alnum:]_]|$)' "$f" |
    while IFS= read -r hit; do
      echo "entrypoint-budget: warning: $f:${hit%%:*}: emphasis caps — state the rule plainly"
    done
done <<EOT
$files
EOT
if [ "$total" -gt 32768 ]; then
  echo "entrypoint-budget: AGENTS.md files total $total bytes (max 32768, Codex limit)" >&2
  rc=1
fi
exit $rc
