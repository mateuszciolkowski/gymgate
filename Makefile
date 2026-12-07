.PHONY: setup dev lint typecheck build ci check test up down

# The native app needs Node 24 and has its own targets: make -C mobile <setup|check|ci> (docs/open-questions.md, OQ-1).

dev: ## Start backend in watch mode (run frontend dev in a second shell: make -C frontend dev)
	$(MAKE) -C backend dev

up: ## Start local Postgres for backend dev
	$(MAKE) -C backend local-up

down: ## Stop local Postgres
	$(MAKE) -C backend local-down

setup: ## Install backend + frontend dependencies and the git hooks
	cd backend && npm ci
	cd frontend && npm ci
	$(MAKE) hooks-install

lint: ## Lint (the backend has no linter)
	$(MAKE) -C frontend lint

typecheck: ## Type-check backend + frontend
	$(MAKE) -C backend typecheck
	$(MAKE) -C frontend typecheck

build: ## Production build of backend (tsc) + frontend (vite)
	cd backend && npm run build
	$(MAKE) -C frontend build

check: ## Full verification for backend + frontend, plus the agent-layer guard and the bilingual docs check
	$(MAKE) -C backend check
	$(MAKE) -C frontend check
	$(MAKE) guard
	$(MAKE) docs-check

test: ## Run all tests, backend + frontend
	$(MAKE) -C backend test
	$(MAKE) -C frontend test

ci: ## Mirror CI pipelines for backend + frontend
	$(MAKE) -C backend ci
	$(MAKE) -C frontend ci

# Agent-layer targets (guard, knowledge, pr-check, hooks-install, ...), generated from .ai/blueprint.json.
# Included last so `dev` stays the default target.
-include .ai/make/agent.mk
