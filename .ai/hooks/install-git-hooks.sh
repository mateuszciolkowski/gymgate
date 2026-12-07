#!/usr/bin/env bash
# Point git at .ai/hooks/git unless another hook manager is already in charge.
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
cd "$(repo_root)" || exit 1

which=""
hp="$(git config --get core.hooksPath || true)"
if [ -n "$hp" ]; then which="core.hooksPath=$hp"
elif [ -d .husky ]; then which="husky"
elif [ -f .pre-commit-config.yaml ]; then which="pre-commit"
elif [ -f lefthook.yml ] || [ -f .lefthook.yml ]; then which="lefthook"
else
  # any executable non-sample script already in .git/hooks (git-lfs etc.) would be silently disabled
  for h in "$(git rev-parse --git-path hooks)"/*; do
    [ -f "$h" ] && [ -x "$h" ] || continue
    case "$h" in *.sample) continue ;; esac
    which="existing hooks (.git/hooks)"
    break
  done
fi

if [ -z "$which" ]; then
  git config core.hooksPath .ai/hooks/git
  echo "installed"
else
  echo "existing hook manager detected ($which): add '.ai/hooks/git/commit-msg \"\$1\"' to your commit-msg hook"
fi
