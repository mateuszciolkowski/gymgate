# .ai/ — agent tooling

Source of truth for the agent layer. Agents and humans use the same scripts; Claude Code hooks, git hooks, make targets and CI are thin wrappers around them.

- `blueprint.json` — approved setup decisions; change it, then regenerate (the `evolve-repo` skill does both).
- `manifest.json` — hashes of generated files, so the generator never overwrites your edits. Files marked `seed` (ADR, lessons and areas indexes, `docs/open-questions.md`, `PRODUCT.md`) are created once and then belong to you and the skills.
- `config.json` — where the agent-facing docs live and in which order to read them; `oversight` (who confirms push, PR/MR and merge; whether finish-task walks the manual test steps) and `review.lenses` (extra review lenses chosen at setup). Change them through the blueprint and `/mc-groundkeeper:evolve`.
- `guards.txt` — co-change rules (`<glob> -> <doc>`), enforced by `hooks/doc-guard.sh`.
- `baseline/` — ratchet baselines; they only shrink.
- `hooks/` — the scripts (bash + git only).
- `make/agent.mk` — make targets for the layer; add `-include .ai/make/agent.mk` to the root `Makefile`, then run `make agent-help`.
- `skills/` — repo skills, exposed to Claude Code via `.claude/skills/` and to other agents via `.agents/skills/`.

Entry points (`AGENTS.md`, `CLAUDE.md`, one pair per component) stay short: `make guard` runs `hooks/entrypoint-budget.sh` (root `AGENTS.md` ≤ 80 lines, component ≤ 40, `CLAUDE.md` ≤ 20, all `AGENTS.md` ≤ 32 KiB). Detail belongs in `docs/`.

## CI: make the agent-layer checks required

CI (`.github/workflows/agent-layer.yml`, `.gitlab/ci/agent-layer.yml`) only runs the same make targets and `hooks/` scripts, from the PR/MR head. Two settings turn them into a gate; without them they are advisory:

- **GitHub** — Settings → Rules → Rulesets (or Branches → branch protection) for the default branch: "Require status checks to pass" and add the `agent-layer` jobs (`guard`, `ratchet`, `commit-format`, `pr-check`, `security-*`, whichever exist); "Require a pull request before merging" with "Require review from Code Owners", so changes to `.ai/`, `.github/` and the entry points need an owner (see `CODEOWNERS`).
- **GitLab** — Settings → Merge requests: "Pipelines must succeed"; Settings → Repository → Protected branches: enable "Code owner approval" for the default branch (and an approval rule if your tier has them), so `.ai/`, `.gitlab-ci.yml` and `.gitlab/` changes need an owner (see `.gitlab/CODEOWNERS`).

Code-owner review is the tamper protection: CI runs the guard scripts from the change itself, so a change that weakens a script is caught by review, not by CI. The `ratchet` and `security-*` jobs run the root `make setup` first. It installs the linters and scanners those jobs call. A tool that make cannot install must already be on the runner or image; the root `README.md` names it. Baseline or suppression growth passes only with the `ratchet-approved` label; on GitLab, start a new MR pipeline after adding it or after editing the MR description (retrying a job keeps the old values).

## Confirmation hooks are best-effort

`hooks/push-guard.sh` and the `ask` rules in `.claude/settings.json` make Claude Code ask before `git push`, PR/MR creation and merge, PR/MR label edits (the `ratchet-approved` label is a human decision) and `gh api` / `glab api` calls with a write method or fields. They read the command text, so aliases, scripts and other indirection can slip past them, `gh api` most of all. Branch protection and code-owner review above are the real backstop.
