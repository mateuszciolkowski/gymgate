#!/usr/bin/env bash
# PreToolUse(Bash): run doc-guard on what a `git commit` would commit; deny on violation.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
here="$(cd "$(dirname "$0")" && pwd)"
cmd="$(json_field command)"
[ -n "$cmd" ] || exit 0
seg="$(printf '%s' "$cmd" | split_cmd | grep -E '(^|[ /])git( +(-C|-c) +[^ ]+)* +commit( |$)' | head -n 1)"
[ -n "$seg" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0

# parse the commit segment: -a/--all, pathspecs after `--` or trailing, skipping flag arguments
all=0 paths="" after="" skip=0 dd=0
set -f
for t in ${seg#*commit}; do
  if [ "$skip" -eq 1 ]; then skip=0; continue; fi
  # a quoted pathspec reaches us as `_` (split_cmd): files unknown, so check the whole worktree
  # ponytail: partly quoted paths (src/"a b".js) slip through; the commit-msg hook and CI still check them
  if [ "$t" = _ ]; then all=1; continue; fi
  if [ "$dd" -eq 1 ]; then paths="$paths $t"; continue; fi
  case "$t" in
    --) dd=1 ;;
    --all) all=1 ;;
    --message | --file | --author | --date | --template | --reuse-message | --reedit-message | --fixup | --squash | --cleanup | --trailer) skip=1 ;;
    --*) ;;
    -S*) ;; # -S[<keyid>]: the key id is attached, never the next word
    -*[mFCct]) skip=1; case "$t" in -*a*) all=1 ;; esac ;; # -m, -sm, -am, -qF: last flag takes the next word
    -*a*) all=1 ;;
    -*) ;;
    *) paths="$paths $t" ;;
  esac
done
case "$cmd" in *"git add"*) all=1 ;; esac # staging happens inside the same command: look at the worktree
tmp="$(mktemp "${TMPDIR:-/tmp}/ainr-files.XXXXXX")" || exit 0
trap 'rm -f "$tmp"' EXIT
if [ -n "$paths" ] && [ "$all" -eq 0 ]; then
  { git diff --cached --name-only --no-renames -- $paths; git ls-files -m -o --exclude-standard -- $paths; } 2>/dev/null | sort -u > "$tmp"
elif [ "$all" -eq 1 ]; then
  changed_files_worktree > "$tmp" 2>/dev/null
else
  changed_files_staged > "$tmp" 2>/dev/null
fi
set +f

# commit_msgs: stdin command -> the commit message git would get, assembled from every -m/--message,
# --trailer, -F/--file (file or `-` + heredoc) and heredoc-backed -m "$(cat <<'EOF' ...)". Exit 3 when
# a source cannot be read statically ($VAR, command substitution, -c/-C reuse, unreadable file).
# ponytail: a small shell tokenizer (quotes, escapes, operators); `cd x && git commit -F rel` reads rel from the root.
commit_msgs() {
  awk -v q="'" 'BEGIN { RS = "\001" }
  { s = s $0 }
  function flush() { if (have || cur != "") { tok[++nt] = cur; dyn[nt] = d } cur = ""; have = 0; d = 0 }
  END {
    n = split(s, L, "\n"); hre = "<<-?[ \t]*[" q "\"]?[A-Za-z_][A-Za-z0-9_]*"
    for (i = 1; i <= n; i++) {
      if (inh) { t = L[i]; if (dash) sub(/^\t+/, "", t); if (t == delim) inh = 0; else body = body L[i] "\n"; continue }
      rest = rest L[i] "\n"
      if (match(L[i], hre) && substr(L[i], RSTART - 1, 1) != "<") {
        m = substr(L[i], RSTART, RLENGTH); dash = (m ~ /^<<-/); sub("^<<-?[ \t]*[" q "\"]?", "", m)
        delim = m; inh = 1; hd = 1
      }
    }
    len = length(rest)
    for (i = 1; i <= len; i++) {
      c = substr(rest, i, 1)
      if (st == 1) { if (c == q) st = 0; else cur = cur c; continue }
      if (st == 2) {
        if (c == "\\") { x = substr(rest, i + 1, 1); i++; if (x == "\n") continue; if (x !~ /[$`"\\]/) cur = cur c; cur = cur x; continue }
        if (c == "\"") { st = 0; continue }
        if (c == "$" || c == "`") d = 1
        cur = cur c; continue
      }
      if (c == "\\") { x = substr(rest, ++i, 1); if (x != "\n") { cur = cur x; have = 1 } continue }
      if (c == q) { st = 1; have = 1; continue }
      if (c == "\"") { st = 2; have = 1; continue }
      if (c == " " || c == "\t") { flush(); continue }
      if (c ~ /[;&|()\n]/) { flush(); tok[++nt] = "\001"; continue }
      if (c == "#" && !have && cur == "") { while (i < len && substr(rest, i + 1, 1) != "\n") i++; continue }
      if (c == "$" || c == "`") d = 1
      cur = cur c; have = 1
    }
    flush(); if (st) bad = 1
    for (k = 1; k <= nt; k++) {
      if (tok[k] !~ /(^|\/)git$/) continue
      j = k + 1
      while (j <= nt && tok[j] ~ /^-/) { if (tok[j] ~ /^(-C|-c|--git-dir|--work-tree|--namespace)$/) j++; j++ }
      if (tok[j] != "commit") continue
      for (j++; j <= nt && tok[j] != "\001" && tok[j] != "--"; j++) {
        t = tok[j]; kind = ""; v = ""
        if (t ~ /^-[^-]/) {
          for (p = 2; p <= length(t); p++) if (substr(t, p, 1) ~ /[mFcC]/) break
          if (p > length(t)) continue
          kind = substr(t, p, 1); v = substr(t, p + 1); vd = dyn[j]
          if (v == "") { j++; v = tok[j]; vd = dyn[j] }
        } else if (t ~ /^--(message|file|trailer|reuse-message|reedit-message)(=|$)/) {
          kind = t; sub(/^--/, "", kind); sub(/=.*/, "", kind); vd = dyn[j]
          if (index(t, "=")) v = substr(t, index(t, "=") + 1); else { j++; v = tok[j]; vd = dyn[j] }
        } else continue
        if (j > nt || v == "\001") { bad = 1; break }
        if (kind == "m" || kind == "message") {
          if (!vd) msg = msg v "\n\n"; else if (hd && v ~ /<</) msg = msg body "\n"; else bad = 1
        } else if (kind == "F" || kind == "file") {
          if (vd) bad = 1
          else if (v == "-") { if (hd) msg = msg body "\n"; else bad = 1 }
          else { got = 0; while ((getline ln < v) > 0) { msg = msg ln "\n"; got = 1 } close(v); if (!got) bad = 1 }
        } else if (kind == "trailer") {
          if (vd) bad = 1
          else { if (v ~ /^Docs-Unchanged[ \t]*[:=]/) { sub(/^Docs-Unchanged[ \t]*[:=][ \t]*/, "", v); v = "Docs-Unchanged: " v } msg = msg v "\n" }
        } else bad = 1 # -c/-C/--reuse-message/--reedit-message: message comes from another commit
      }
    }
    printf "%s", msg
    exit bad ? 3 : 0
  }'
}

# the git commit-msg hook (installed by install-git-hooks.sh, or chained from another manager) runs doc-guard
msg_hook_installed() {
  local d
  d="$(git config --get core.hooksPath 2>/dev/null)" || d="$(git rev-parse --git-path hooks 2>/dev/null)" || return 1
  grep -qE 'doc-guard|\.ai/hooks/git/commit-msg' "${d:-.git/hooks}/commit-msg" 2>/dev/null
}

text="$(printf '%s' "$cmd" | commit_msgs)"
parsed=$?
out="$(bash "$here/doc-guard.sh" --files "$tmp" --msg-text "$text" 2>&1)"
[ $? -eq 0 ] && exit 0
if [ "$parsed" -ne 0 ]; then
  msg_hook_installed && exit 0
  emit_perm deny "$out
commit-guard could not read the commit message from this command (\$VAR, command substitution, -C/-c reuse or an unreadable -F file), so it cannot see a Docs-Unchanged trailer. Use plain -m arguments, --trailer \"Docs-Unchanged: <reason>\" or git commit -F <file>, or install the git hooks (make hooks-install) so the commit-msg hook checks the message."
  exit 0
fi
emit_perm deny "$out
(A Docs-Unchanged: <reason> line counts in any -m paragraph, a --trailer value, an -F file or a heredoc message.)"
exit 0
