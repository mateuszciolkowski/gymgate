#!/usr/bin/env bash
# PreToolUse(Edit|Write|MultiEdit): on the first touch of a file in a session, inject titles+paths of
# matching knowledge entries (<= 2000 chars). Never blocks.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
here="$(cd "$(dirname "$0")" && pwd)"
in="$(cat)"
f="$(printf '%s' "$in" | json_field file_path)"
[ -n "$f" ] || exit 0
sid="$(printf '%s' "$in" | json_field session_id)"
cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0
root="$(pwd -P)"
# Write may target a directory that does not exist yet: resolve the nearest existing ancestor
d="$(dirname "$f")" tail="$(basename "$f")"
while [ ! -d "$d" ] && [ "$d" != "/" ] && [ "$d" != "." ]; do tail="$(basename "$d")/$tail"; d="$(dirname "$d")"; done
d="$(cd "$d" 2>/dev/null && pwd -P)" || exit 0
abs="$d/$tail"
seen="$(seen_file "$sid")"
grep -qxF "inject:$abs" "$seen" 2>/dev/null && exit 0
printf 'inject:%s\n' "$abs" >> "$seen"
lines="$(bash "$here/knowledge-lookup.sh" "$abs" 2>/dev/null)"
[ -n "$lines" ] || exit 0
rel="${abs#"$root"/}"
text="Knowledge for $rel:" total="${#text}" n=0 total_n="$(printf '%s\n' "$lines" | wc -l | tr -d ' ')"
while IFS= read -r l; do
  hint="… $((total_n - n)) more: run knowledge-lookup.sh $rel"
  need=$((total + ${#l} + 1))
  [ $((n + 1)) -lt "$total_n" ] && need=$((need + ${#hint} + 1)) # keep room for the hint
  if [ "$need" -gt 2000 ]; then
    text="$text
$hint"
    break
  fi
  text="$text
$l"
  total=$((total + ${#l} + 1)) n=$((n + 1))
done <<EOT
$lines
EOT
emit_ctx PreToolUse "$text"
exit 0
