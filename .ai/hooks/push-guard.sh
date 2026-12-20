#!/usr/bin/env bash
# PreToolUse(Bash): remote actions -> ask, per oversight.remote in .ai/config.json (missing = ask);
# hook-bypass attempts -> deny in every mode; otherwise silent.
#   ask  (default): push, PR/MR creation, posting, merge, label edits, gh|glab api writes all ask.
#   auto: remote actions pass.
# In every mode: the ratchet-approved label and core.hooksPath / SKIP= mentions ask.
# Segments are separated by & ; | and newline only (line continuations are joined first).
# Remote checks run on a coarse view: quote chars and backslashes deleted, word-bounded unanchored match,
# so wrappers, subshells and quoting cannot hide a push (a commit message mentioning "git push" gets a
# harmless ask). DENY (core.hooksPath, SKIP=, commit --no-verify/-n) runs only on the quote-stripped
# precise view, so message text is not denied. ponytail: `gh api` is best-effort (aliases, scripts).
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
cmd="$(json_field command)"
[ -n "$cmd" ] || exit 0

W='[^[:alnum:]_-]'
sep() { tr '&;|' '\n\n\n'; }
nlbs=$'\\\n'
joined="${cmd//"$nlbs"/ }" # line continuations -> space
coarse="$(printf '%s\n' "$joined" | tr -d "'\"\\\\" | sep)"
precise="$(printf '%s' "$joined" | split_cmd | tr -d '\\' | sep)"
has() { grep -Eq "$1"; } # stdin = view; matches any segment
GITW="(^|$W)git($W|\$)"
GIT="(^|$W)git($W.*)?$W"
COMMIT="(^|$W)git( +(-[Cc] +[^ ]+|--[^ ]+( +[^- ][^ ]*)?|-[^ ]+))* +commit($W|\$)"
API="(^|$W)(gh|glab)($W.*)?${W}api($W|\$)"
BYPASS="may bypass the repo hooks (core.hooksPath / SKIP=): confirm with the user"

mode=ask
cfg="${CLAUDE_PROJECT_DIR:-.}/.ai/config.json"
[ -f "$cfg" ] && [ "$(json_field remote <"$cfg")" = auto ] && mode=auto

hit() { printf '%s\n' "$coarse" | has "$1"; }
PUSH="${GIT}push($W|\$)"
CREATE="(^|$W)gh($W.*)?${W}pr($W.*)?${W}create($W|\$)|(^|$W)glab($W.*)?${W}mr($W.*)?${W}create($W|\$)"
POST="(^|$W)gh($W.*)?${W}pr($W.*)?${W}(comment|review)($W|\$)|(^|$W)gh($W.*)?${W}issue($W.*)?${W}comment($W|\$)|(^|$W)glab($W.*)?${W}mr($W.*)?${W}(note|approve|comment)($W|\$)"
MERGE="(^|$W)gh($W.*)?${W}pr($W.*)?${W}merge($W|\$)|(^|$W)glab($W.*)?${W}mr($W.*)?${W}merge($W|\$)|(^|$W)gh($W.*)?${W}pr($W.*)?${W}edit($W.*)? --add-label|(^|$W)glab($W.*)?${W}mr($W.*)?${W}update($W.*)? --(un)?label"
api_write() {
  printf '%s\n' "$coarse" | grep -E "$API" | tr '[:upper:]' '[:lower:]' | grep -vE -- ' (-x *|--method[ =]*)get( |$)' |
    has ' (-x *|--method[ =]*)(post|put|patch|delete)( |$)| (-f|--field|--raw-field|--input)([ =]|$)| -f[^ ]'
}
# remote=auto still asks for anything aimed at main: a push naming main,
# a PR created without --base dev (the default branch is main), or a merge of a PR whose base is not dev (looked up with gh; a failed lookup asks too).
main_target() {
  printf '%s\n' "$coarse" | grep -E "$PUSH" | has "${W}(main|[^ ]*:main)($W|\$)" && return 0
  local c; c="$(printf '%s\n' "$coarse" | grep -E "$CREATE")"
  [ -n "$c" ] && ! printf '%s\n' "$c" | has "(--base|-B)[ =]+dev($W|\$)" && return 0
  local m n
  m="$(printf '%s\n' "$coarse" | grep -E "$MERGE" | head -1)"
  [ -n "$m" ] || return 1
  n="$(printf '%s\n' "$m" | grep -oE "merge +[0-9]+" | grep -oE '[0-9]+$')"
  [ "$(gh pr view $n --json baseRefName -q .baseRefName 2>/dev/null)" != dev ]
}
verdict=""
if printf '%s\n' "$precise" | grep -E "$GITW" | tr '[:upper:]' '[:lower:]' | grep -v -- '--get' |
  has 'core\.hookspath *=|core\.hookspath +[^ ]|--unset.* core\.hookspath'; then
  verdict="deny:changing core.hooksPath bypasses the repo hooks"
elif printf '%s\n' "$precise" | grep -E "$GITW" | has '(^|[[:space:]])SKIP='; then
  verdict="deny:SKIP= bypasses the repo hooks"
elif printf '%s\n' "$precise" | grep -E "$COMMIT" | has '(^| )(--no-verify|-[a-zA-Z]*n[a-zA-Z]*)( |$)'; then
  verdict="deny:git commit --no-verify / -n bypasses the repo hooks"
elif [ "$mode" = ask ] && { hit "$PUSH" || hit "$CREATE" || hit "$POST"; }; then
  verdict="ask:push / PR creation / posting needs explicit user confirmation"
elif [ "$mode" = ask ] && { hit "$MERGE" || api_write; }; then
  verdict="ask:merge, PR/MR label edits and API writes need explicit user confirmation"
elif [ "$mode" = auto ] && main_target; then
  verdict="ask:this targets main (production): confirm with the user"
elif hit "ratchet-approved"; then
  verdict="ask:the ratchet-approved label lets a lint baseline grow: confirm with the user"
elif printf '%s\n' "$coarse" | tr '[:upper:]' '[:lower:]' | has 'core\.hookspath|(^|[[:space:]])skip='; then
  verdict="ask:$BYPASS"
fi
case "$verdict" in
  deny:*) emit_perm deny "${verdict#deny:}" ;;
  ask:*) emit_perm ask "${verdict#ask:}" ;;
esac
exit 0
