#!/usr/bin/env bash
# oq-check.sh: TODO(OQ-N) markers in tracked files <-> entries in docs/open-questions.md.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
cd "$(repo_root)" || exit 1

OQF=docs/open-questions.md
markers="$(git ls-files -z | grep -zv "^$OQF\$" | xargs -0 grep -IhoE 'TODO\(OQ-[0-9]+\)' 2>/dev/null |
  sed -E 's/TODO\((OQ-[0-9]+)\)/\1/' | sort -u)"

if [ ! -f "$OQF" ]; then
  [ -z "$markers" ] && exit 0
  echo "$OQF is missing but markers exist: $(echo $markers)" >&2
  exit 1
fi

rc=0
for m in $markers; do
  grep -qE "^## $m( |\$)" "$OQF" || { echo "$m: marker in code has no entry in $OQF"; rc=1; }
done

# open entries: "<id> <scope>" per entry
awk '
  function flush() { if (id != "" && open) print id, scope }
  /^## OQ-[0-9]+/ { flush(); id=$2; open=0; scope="" ; next }
  /^Status:[ \t]*open/ { open=1 }
  /^Scope:[ \t]*global/ { scope="global" }
  END { flush() }
' "$OQF" | while read -r id scope; do
  [ "$scope" = global ] && continue
  printf '%s\n' "$markers" | grep -qx "$id" || echo "$id: open entry has no TODO($id) marker and is not Scope: global"
done > "${TMPDIR:-/tmp}/oq.$$"
if [ -s "${TMPDIR:-/tmp}/oq.$$" ]; then cat "${TMPDIR:-/tmp}/oq.$$"; rc=1; fi
rm -f "${TMPDIR:-/tmp}/oq.$$"
exit $rc
