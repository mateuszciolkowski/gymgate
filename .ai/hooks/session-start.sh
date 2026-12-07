#!/usr/bin/env bash
# SessionStart: short orientation (<= 10 lines). Side-effect free.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0
order="$(sed -n '/"readingOrder"/,/\]/p' .ai/config.json 2>/dev/null | grep -o '"[^"]*\.md"' | tr -d '"' | tr '\n' ' ')"
lessons=""
[ -d docs/lessons ] && lessons=", lessons with capture-lesson"
text="$(grep -m1 '^Status:' AGENTS.md 2>/dev/null || echo 'Status: unknown (no AGENTS.md)')
Reading order: ${order:-AGENTS.md}"
if [ -f docs/open-questions.md ]; then
  open="$(grep -c '^Status:[[:space:]]*open' docs/open-questions.md 2>/dev/null)"
  text="$text
Open questions: ${open:-0} open (docs/open-questions.md)"
fi
skills=""
[ -d .ai/skills/capture-decision ] && skills="Record decisions with capture-decision${lessons}"
[ -d .ai/skills/finish-task ] && skills="${skills:+$skills; }write acceptance criteria to TASK.md in the git dir before coding, finish the task with finish-task"
[ -n "$skills" ] && text="$text
$skills."
if [ -f .ai/hooks/push-guard.sh ]; then
  if [ "$(json_field remote <.ai/config.json 2>/dev/null)" = auto ]; then
    text="$text
Oversight: auto, remote actions run without confirmation."
  else
    text="$text
Push and PR/MR creation need explicit user confirmation."
  fi
fi
emit_ctx SessionStart "$text"
exit 0
