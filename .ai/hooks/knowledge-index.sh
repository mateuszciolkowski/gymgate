#!/usr/bin/env bash
# Build .ai/knowledge-index.txt: <glob>\t<entry path>\t<title>, sorted.
# Entries: docs/{adr,lessons,areas}/*.md with a non-empty `paths: [..]` front matter list.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
cd "$(repo_root)" || exit 1

mkdir -p .ai
tmp="$(mktemp "${TMPDIR:-/tmp}/kidx.XXXXXX")" || exit 1
trap 'rm -f "$tmp"' EXIT

for f in docs/adr/*.md docs/lessons/*.md docs/areas/*.md; do
  [ -f "$f" ] || continue
  case "${f##*/}" in README.md | TEMPLATE.md) continue ;; esac
  # front matter = lines between the first two '---'; inline list only
  paths="$(awk 'NR==1 && $0!="---"{exit} NR>1 && $0=="---"{exit} /^paths:/{sub(/^paths:[ \t]*/,""); print; exit}' "$f")"
  paths="${paths#\[}"
  paths="${paths%\]}"
  title="$(grep -m1 '^# ' "$f" | sed 's/^# //')"
  printf '%s\n' "$paths" | tr ',' '\n' | while IFS= read -r g; do
    g="$(printf '%s' "$g" | sed -E "s/^[[:space:]]+//; s/[[:space:]]+\$//; s/^[\"']//; s/[\"']\$//")"
    [ -n "$g" ] && printf '%s\t%s\t%s\n' "$g" "$f" "$title"
  done
done | LC_ALL=C sort > "$tmp"

mv "$tmp" .ai/knowledge-index.txt
trap - EXIT
