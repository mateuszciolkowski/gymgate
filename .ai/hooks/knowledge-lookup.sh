#!/usr/bin/env bash
# knowledge-lookup.sh <file>: print "- <entry path> — <title>" for index globs matching <file>.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
[ "$#" -eq 1 ] || die "usage: knowledge-lookup.sh <file>"
here="$(cd "$(dirname "$0")" && pwd)"
root="$(repo_root)" || exit 1
cd "$root" || exit 1

# normalise: absolute path under the repo -> repo-relative; outside the repo -> nothing
f="${1#./}"
case "$f" in
  "$root"/*) f="${f#"$root"/}" ;;
  /*) exit 0 ;;
esac

idx=.ai/knowledge-index.txt
if [ ! -f "$idx" ] || [ -n "$(find docs/adr docs/lessons docs/areas -name '*.md' -newer "$idx" 2>/dev/null | head -n 1)" ]; then
  bash "$here/knowledge-index.sh" || exit 1
fi

while IFS="$(printf '\t')" read -r glob path title; do
  glob_match "$f" "$glob" && printf -- '- %s — %s\n' "$path" "$title"
done < "$idx"
exit 0
