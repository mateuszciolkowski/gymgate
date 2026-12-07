#!/usr/bin/env bash
# Conventional Commits check. Usage: commit-format.sh <msg-file> | --range <base> <head>
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"

RE='^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9._/-]+\))?!?: .+'

ok_subject() {
  case "$1" in "Merge "* | "Revert \""*) return 0 ;; esac
  [[ "$1" =~ $RE ]]
}

rc=0
check() {
  ok_subject "$1" || { echo "commit-format: not a Conventional Commit: '$1' (expected 'type(scope): subject')" >&2; rc=1; }
}

if [ "$1" = "--range" ]; then
  require_ref "$2"
  require_ref "$3"
  subjects="$(git log --no-merges --format=%s "$2..$3")" || exit 1
  while IFS= read -r s; do [ -n "$s" ] && check "$s"; done <<EOT
$subjects
EOT
else
  # first non-comment line of the message file
  subj="$(grep -v '^#' "$1" | sed -n '1p')"
  check "$subj"
fi
exit $rc
