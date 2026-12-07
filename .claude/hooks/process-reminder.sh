#!/usr/bin/env bash
# PostToolUse hook (Edit|Write): when the edited file is listed under `code:` in a
# docs/processes/*/process.md, remind the agent to update that process. A reminder only:
# it never blocks and always exits 0.
python3 -c '
import glob, json, os, re, subprocess, sys

path = (json.load(sys.stdin).get("tool_input") or {}).get("file_path") or ""
if not path:
    sys.exit(0)
path = os.path.realpath(path)
# The repo root of the edited file itself, so an edit inside a worktree matches that worktree.
git = subprocess.run(
    ["git", "-C", os.path.dirname(path), "rev-parse", "--show-toplevel"],
    capture_output=True, text=True,
)
root = git.stdout.strip() if git.returncode == 0 else os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd())
root = os.path.realpath(root)
rel = os.path.relpath(path, root)

lines = []
for doc in sorted(glob.glob(os.path.join(root, "docs/processes/*/process.md"))):
    # Front matter as docs/processes/README.md defines it: `key: value`, `- item`, ` #` comments.
    process_id, key, code = os.path.basename(os.path.dirname(doc)), None, []
    with open(doc, encoding="utf-8") as fh:
        if fh.readline().strip() != "---":
            continue
        for raw in fh:
            line = re.sub(r"(^|\s)#.*", "", raw).rstrip()
            if line.strip() == "---":
                break
            if m := re.match(r"(\w+):\s*(.*)", line):
                key = m.group(1)
                if key == "id" and m.group(2):
                    process_id = m.group(2)
            elif key == "code" and (m := re.match(r"\s*-\s+(\S.*)", line)):
                code.append(m.group(1).strip())
    if rel in code:
        lines.append(
            f"This file belongs to process {process_id} — "
            f"update docs/processes/{process_id}/ (skill processes)."
        )
if lines:
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PostToolUse", "additionalContext": "\n".join(lines)}}, ensure_ascii=False))
' 2>/dev/null
exit 0
