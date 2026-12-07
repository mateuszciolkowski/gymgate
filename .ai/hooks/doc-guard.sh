#!/usr/bin/env bash
# Code/doc co-change guard. Rules live in .ai/guards.txt ("<glob> -> <doc>").
# Modes: --staged | --worktree | --range <base> <head> | --files <file-with-paths>
# Override: --msg-file <f> | --msg-text <s> (range mode reads commit messages in range).
# Exit 0 ok, 1 violations, 2 override present but reason invalid.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"

mode="" base="" head="" listfile="" msg=""
usage() { die "doc-guard: usage: --staged | --worktree | --range <base> <head> | --files <file> [--msg-file <f> | --msg-text <s>]"; }
while [ $# -gt 0 ]; do
  case "$1" in
    --staged | --worktree) mode="$1"; shift ;;
    --range) [ $# -ge 3 ] || usage; mode="--range"; base="$2"; head="$3"; shift 3 ;;
    --files) [ $# -ge 2 ] || usage; mode="--files"; listfile="$2"; shift 2 ;;
    --msg-file) [ $# -ge 2 ] || usage; msg="$(cat "$2")" || exit 1; shift 2 ;;
    --msg-text) [ $# -ge 2 ] || usage; msg="$2"; shift 2 ;;
    *) die "doc-guard: unknown argument $1" ;;
  esac
done

case "$mode" in
  --staged) files="$(changed_files_staged)" || exit 1 ;;
  --worktree) files="$(changed_files_worktree)" || exit 1 ;;
  --range)
    files="$(changed_files_range "$base" "$head")" || exit 1
    msg="$(git log --format=%B "$base..$head")" || exit 1
    ;;
  --files) files="$(cat "$listfile")" || exit 1 ;;
  *) die "doc-guard: pick one of --staged --worktree --range --files" ;;
esac

# Rules: index (falling back to HEAD) for staged/files, the BASE commit for range
# (a PR cannot delete its own rules), the worktree file for --worktree.
case "$mode" in
  --range) rules="$(git show "$base:.ai/guards.txt" 2>/dev/null)" ;;
  --worktree) rules="$(cat "$(repo_root)/.ai/guards.txt" 2>/dev/null)" ;;
  *) rules="$(git show :.ai/guards.txt 2>/dev/null || git show HEAD:.ai/guards.txt 2>/dev/null)" ;;
esac
if [ $? -ne 0 ]; then
  echo "doc-guard: no .ai/guards.txt found — no rules enforced" >&2
  exit 0
fi

# Does any changed file equal <doc> or live under <doc>/ ?
doc_touched() {
  local f d="${1%/}"
  while IFS= read -r f; do
    [ "$f" = "$d" ] && return 0
    case "$f" in "$d"/*) return 0 ;; esac
  done <<EOT
$files
EOT
  return 1
}

viol=""
while IFS= read -r line || [ -n "$line" ]; do
  line="${line%"${line##*[![:space:]]}"}" # drop trailing whitespace, incl. CR from CRLF files
  case "$line" in "" | "#"*) continue ;; esac
  case "$line" in *" -> "*) ;; *) continue ;; esac
  glob="${line%% -> *}"
  doc="${line#* -> }"
  doc_touched "$doc" && continue
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    glob_match "$f" "$glob" || continue
    viol="$viol$(printf "doc-guard: %s matches '%s' → update %s (or add a 'Docs-Unchanged: <reason>' trailer explaining why %s is still accurate)" "$f" "$glob" "$doc" "$doc")
"
  done <<EOT
$files
EOT
done <<EOT
$rules
EOT

[ -z "$viol" ] && exit 0

# ponytail: in range mode any valid trailer overrides every violation in the range
reasons="$(printf '%s\n' "$msg" | sed -n -E 's/^Docs-Unchanged:[[:space:]]*(.*)$/\1/p')"
if [ -n "$reasons" ]; then
  while IFS= read -r r; do
    valid_override_reason "$r" || {
      echo "doc-guard: invalid Docs-Unchanged reason '$r' (>= 30 chars, not a placeholder like n/a)" >&2
      exit 2
    }
  done <<EOT
$reasons
EOT
  exit 0
fi

printf '%s' "$viol" >&2
exit 1
