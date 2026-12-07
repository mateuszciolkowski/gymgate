#!/usr/bin/env bash
# Stop: doc debt blocks; lesson / finish-task reminders are non-blocking (once per session).
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
here="$(cd "$(dirname "$0")" && pwd)"
in="$(cat)"
printf '%s' "$in" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true' && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0

msg="$(bash "$here/doc-guard.sh" --worktree 2>&1)"
if [ $? -ne 0 ]; then
  printf '{"decision":"block","reason":"%s"}\n' "$(json_esc "$msg")"
  exit 0
fi

seen="$(seen_file "$(printf '%s' "$in" | json_field session_id)")"
grep -qxF stop-nudged "$seen" 2>/dev/null && exit 0
git rev-parse --verify -q HEAD >/dev/null || exit 0
note=""
subj="$(git log -1 --format=%s)"
case "$subj" in
  fix*)
    [ -d docs/lessons ] &&
    ! git diff-tree --root --no-commit-id --name-only -r HEAD | grep -q '^docs/lessons/' &&
      note="Consider capture-lesson for this fix (skip if trivial)."
    ;;
esac
base="$(git symbolic-ref -q --short refs/remotes/origin/HEAD 2>/dev/null)"
if [ -z "$base" ]; then
  for b in main master; do git rev-parse --verify -q "refs/heads/$b" >/dev/null && { base="$b"; break; }; done
fi
if [ -n "$base" ] && [ "$(git rev-list --count "$base..HEAD" 2>/dev/null)" -gt 0 ]; then
  note="${note:+$note }When the task is done, run finish-task."
fi
[ -n "$note" ] || exit 0
echo stop-nudged >> "$seen"
emit_ctx Stop "$note"
exit 0
