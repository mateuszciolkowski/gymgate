# Agent-layer targets. Include from the root Makefile: -include .ai/make/agent.mk
# Generated from .ai/blueprint.json; change the blueprint and regenerate instead of editing.
BASE ?= origin/dev
PR_BODY ?=

.PHONY: guard knowledge pr-check hooks-install docs-check agent-help

guard:
	bash .ai/hooks/doc-guard.sh --range $(BASE) HEAD
	bash .ai/hooks/entrypoint-budget.sh


knowledge:
	bash .ai/hooks/knowledge-index.sh

pr-check:
	@test -n "$(PR_BODY)" || { echo "usage: make pr-check PR_BODY=<file> [BASE=<ref>]" >&2; exit 2; }
	bash .ai/hooks/pr-check.sh "$(PR_BODY)" $(BASE) HEAD

hooks-install:
	bash .ai/hooks/install-git-hooks.sh

docs-check:
	node scripts/check-bilingual-docs.mjs

agent-help:
	@printf '%s\n' 'guard            doc co-change rules since BASE (origin/dev) and entry-point budgets'
	@printf '%s\n' 'knowledge        rebuild .ai/knowledge-index.txt'
	@printf '%s\n' 'pr-check         check a PR/MR body: make pr-check PR_BODY=<file>'
	@printf '%s\n' 'hooks-install    install the git hooks'
	@printf '%s\n' 'docs-check       bilingual docs: the Polish half mirrors the English one'
	@printf '%s\n' 'agent-help       list the agent-layer targets'
