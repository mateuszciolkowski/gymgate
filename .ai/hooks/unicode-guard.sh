#!/usr/bin/env bash
# Fails on invisible/bidi Unicode in agent-facing files.
# Usage: unicode-guard.sh [--staged | --range <base> <head> | <files...>]  (no args = all tracked files in scope)
# BSD grep has no -P, so: LC_ALL=C grep with literal UTF-8 byte patterns.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"

in_scope() {
  local p
  for p in AGENTS.md CLAUDE.md '*/AGENTS.md' '*/CLAUDE.md' PRODUCT.md '.claude/*' '.ai/*' 'docs/*.md'; do
    glob_match "$1" "$p" && return 0
  done
  return 1
}

mode="" head=""
case "${1:-}" in
  --staged) mode=staged; cand="$(changed_files_staged)" || exit 1 ;;
  --range)
    [ $# -ge 3 ] || die "unicode-guard: --range needs <base> <head>"
    mode=range; head="$3"
    cand="$(changed_files_range "$2" "$3")" || exit 1
    ;;
  "") cand="$(git -c core.quotepath=off ls-files)" || exit 1 ;;
  *) cand="" ;;
esac

# Scan what will be committed: the index blob (staged) or the head blob (range).
tmp="$(mktemp "${TMPDIR:-/tmp}/unicode-guard.XXXXXX")" || exit 1
trap 'rm -f "$tmp"' EXIT
fetch_blob() { # <file> -> $tmp ; non-zero if the file is not there (e.g. deleted)
  case "$mode" in
    staged) git show ":$1" > "$tmp" 2>/dev/null ;;
    range) git show "$head:$1" > "$tmp" 2>/dev/null ;;
    *) [ -f "$1" ] && cat "$1" > "$tmp" ;;
  esac
}

list=""
if [ -n "${1:-}" ] && [ "$1" != "--staged" ] && [ "$1" != "--range" ]; then
  for f in "$@"; do list="$list$f
"; done
else
  while IFS= read -r f; do
    [ -n "$f" ] && in_scope "$f" && list="$list$f
"
  done <<EOT
$cand
EOT
fi

# label|byte pattern (ERE over raw bytes)
PATTERNS="U+E0000-E007F|$(printf '\363\240[\200\201]')
U+200B-200F|$(printf '\342\200[\213-\217]')
U+202A-202E|$(printf '\342\200[\252-\256]')
U+2060-2064|$(printf '\342\201[\240-\244]')
U+2066-2069|$(printf '\342\201[\246-\251]')
U+FEFF|$(printf '\357\273\277')"

scan() {
  local f label pat n
  while IFS= read -r f; do
    [ -n "$f" ] && fetch_blob "$f" || continue
    while IFS='|' read -r label pat; do
      for n in $(LC_ALL=C grep -anE "$pat" "$tmp" 2>/dev/null | cut -d: -f1); do
        echo "unicode-guard: $f:$n: $label"
      done
    done <<EOT
$PATTERNS
EOT
  done <<EOT
$list
EOT
}

hits="$(scan)"
[ -z "$hits" ] && exit 0
printf '%s\n' "$hits" >&2
exit 1
