#!/usr/bin/env bash
# Shared helpers for .ai/hooks scripts. Source it; do not execute. bash 3.2 compatible.
#
# Claude Code hook contract relied on by the *-guard/inject/stop/session scripts (verified 2026-12):
#  - stdin: one JSON object with session_id, tool_name, tool_input.command | tool_input.file_path,
#    stop_hook_active (Stop). CLAUDE_PROJECT_DIR is set in the hook environment.
#  - exit 0 = success, stdout JSON is parsed; exit 2 = blocking error (stderr is the reason);
#    any other non-zero is a NON-blocking error, so guards never exit non-zero themselves.
#  - JSON lives in hookSpecificOutput with hookEventName: {permissionDecision: allow|ask|deny,
#    permissionDecisionReason, additionalContext}. additionalContext works for SessionStart,
#    PreToolUse, PostToolUse and Stop (<= 10 000 chars).
#  - Stop blocks with top-level {"decision":"block","reason":...}; check stop_hook_active to avoid loops.

repo_root() { git rev-parse --show-toplevel; }

die() { echo "$*" >&2; exit 1; }

# glob_match <path> <glob>: bash pattern match; '*' and '**' both cross '/'.
glob_match() { [[ "$1" == $2 ]]; }

changed_files_staged() { git -c core.quotepath=off diff --cached --name-only --no-renames; }

# Staged + unstaged vs HEAD; works before the first commit.
changed_files_worktree() {
  if git rev-parse --verify -q HEAD >/dev/null; then
    git -c core.quotepath=off diff --name-only --no-renames HEAD
  else
    { changed_files_staged; git -c core.quotepath=off diff --name-only --no-renames; } | sort -u
  fi
}

require_ref() { # <ref>
  git rev-parse --verify -q "$1^{commit}" >/dev/null ||
    die "base ref $1 not found — fetch full history (fetch-depth: 0 / GIT_DEPTH: 0)"
}

changed_files_range() { # <base> <head>
  require_ref "$1"
  require_ref "$2"
  git merge-base "$1" "$2" >/dev/null 2>&1 ||
    die "no merge base between $1 and $2 — fetch full history (fetch-depth: 0 / GIT_DEPTH: 0)"
  git -c core.quotepath=off diff --name-only --no-renames "$1...$2"
}

# json_field <name>: stdin JSON -> first string value of key, unescaped (\" \\ \n \t).
# ponytail: regex JSON field extraction, swap for a real parser if hook payloads get nested
json_field() {
  local bs
  bs="$(printf '\001')"
  tr '\n' ' ' |
    grep -oE "\"$1\"[[:space:]]*:[[:space:]]*\"([^\"\\\\]|\\\\.)*\"" | head -n 1 |
    sed -E "s/^\"$1\"[[:space:]]*:[[:space:]]*\"//; s/\"\$//; s/\\\\\\\\/$bs/g; s/\\\\\"/\"/g; s/\\\\t/	/g; s/\\\\n/\\
/g; s/$bs/\\\\/g"
}

# valid_override_reason <text>: >= 30 chars and not in the deny-list.
valid_override_reason() {
  local r l
  r="$(printf '%s' "$1" | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//')"
  [ "${#r}" -ge 30 ] || return 1
  l="$(printf '%s' "$r" | tr '[:upper:]' '[:lower:]')"
  case "$l" in
    "n/a" | na | none | "no change" | "no changes" | trivial | minor | "docs ok" | "not needed" | skip) return 1 ;;
  esac
  return 0
}

# json_esc <text>: JSON string body (no surrounding quotes).
json_esc() {
  printf '%s' "$1" | awk 'BEGIN { ORS = "" } {
    gsub(/\\/, "\\\\"); gsub(/"/, "\\\""); gsub(/\t/, "\\t"); gsub(/\r/, "\\r")
    if (NR > 1) print "\\n"
    print }'
}

emit_ctx() { # <event> <text>: non-blocking context
  printf '{"hookSpecificOutput":{"hookEventName":"%s","additionalContext":"%s"}}\n' "$1" "$(json_esc "$2")"
}

emit_perm() { # <allow|ask|deny> <reason>: PreToolUse decision
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"%s","permissionDecisionReason":"%s"}}\n' "$1" "$(json_esc "$2")"
}

# safe_id <text>: [A-Za-z0-9_-] only, for use in file names.
safe_id() { printf '%s' "${1:-unknown}" | tr -c 'A-Za-z0-9_-' '_'; }

# seen_file <session_id>: per-session marker list.
seen_file() { printf '%s/ainr-%s.seen' "${TMPDIR:-/tmp}" "$(safe_id "$1")"; }

# split_cmd: stdin command -> one simple command per line, quoted spans replaced by _ (so message text
# cannot fake a command). Splits on ; && || | newline and also yields every `bash|sh|zsh -c '...'` payload.
split_cmd() {
  local c nl
  c="$(cat)"
  nl="$(printf '\001')"
  { printf '%s\n' "$c"
    printf '%s\n' "$c" | sed -nE "s/.*(^|[ ;&|])(ba|z)?sh +-c +['\"](.*)['\"].*/\3/p"; } |
    tr '\n' "$nl" | sed -E "s/\"[^\"]*\"/_/g; s/'[^']*'/_/g" | tr "$nl" '\n' |
    sed -E 's/(&&|\|\||[;|])/\
/g'
}
