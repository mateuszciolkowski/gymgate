.PHONY: setup dev lint typecheck build ci check test up down processes-build processes-check processes-view e2e-up e2e e2e-down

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

check: ## Full verification for backend + frontend, plus the agent-layer guard, the bilingual docs check and the process docs guard
	$(MAKE) -C backend check
	$(MAKE) -C frontend check
	$(MAKE) guard
	$(MAKE) docs-check
	$(MAKE) processes-check

# ── Business processes (docs/processes/, ADR 010) ────────────────────────────
# Runs docs/processes/<id>/e2e/<id>.postman_collection.json; pinned by digest, bump it on purpose.
# Its bundled Node packages may carry known CVEs: accepted for local e2e only, never CI/deploy.
NEWMAN_IMAGE ?= postman/newman:6.1.3-alpine@sha256:d9b5e780ead0026bbb37f3759cd7b10fc8a88cd4030c8266a7c5e343d75a5198
# One collection per process; PROCESS=<process id> picks one, otherwise all of them run in turn.
E2E_COLLECTIONS = docs/processes/$(or $(PROCESS),*)/e2e/$(or $(PROCESS),*).postman_collection.json
# Its own compose project: own network and volume, never the dev database.
E2E_COMPOSE := docker compose -p gymgate-e2e -f infra/e2e/compose.e2e.yml

processes-build: ## Regenerate every diagram of docs/processes (.bpmn + .svg, pl and en) from its .diagram.toml
	python3 scripts/processes/build_diagrams.py

processes-check: ## The process docs guard: diagrams, collections and code agree (seconds, no stack)
	python3 -m unittest discover -s scripts/processes

processes-view: ## BPMN viewer of docs/processes with PDF export, http://localhost:5174 (needs `make setup`)
	cd frontend && npx --no-install vite --config processes/vite.config.ts

e2e-up: ## Build and start the separate e2e stack (project gymgate-e2e, own database), migrate, seed
	$(E2E_COMPOSE) up -d --build --wait || \
	  { echo "ERROR: the e2e stack did not become healthy (GET /health/db). See: docker logs gymgate-e2e-api-1" >&2; exit 1; }
	$(E2E_COMPOSE) exec -T api npm run seed

e2e: ## Process e2e tests (Newman) on the e2e stack; needs `make e2e-up`; PROCESS=<process id> runs one
	@for c in $(E2E_COLLECTIONS); do test -f "$$c" || \
	  { echo "ERROR: no collection $$c - PROCESS is a process id, a folder of docs/processes/ (e.g. make e2e PROCESS=workout)." >&2; exit 1; }; done
	@test -n "$$($(E2E_COMPOSE) ps --status running -q api 2>/dev/null)" || \
	  { echo "ERROR: the e2e stack is not running - start it with 'make e2e-up' (and stop it with 'make e2e-down')." >&2; exit 1; }
	@failed=""; for c in $(E2E_COLLECTIONS); do \
	  echo "== $$c"; \
	  docker run --rm --network gymgate-e2e_default -v "$(CURDIR)/docs/processes":/etc/newman:ro $(NEWMAN_IMAGE) \
	    run "$${c#docs/processes/}" -e local.postman_environment.json --env-var base_url=http://api:3000 || failed="$$failed $$c"; \
	done; \
	test -z "$$failed" || { echo "ERROR: e2e failed in:$$failed" >&2; exit 1; }

e2e-down: ## Stop the e2e stack and DELETE its data (only the gymgate-e2e volume)
	$(E2E_COMPOSE) down -v

test: ## Run all tests, backend + frontend
	$(MAKE) -C backend test
	$(MAKE) -C frontend test

ci: ## Mirror CI pipelines for backend + frontend
	$(MAKE) -C backend ci
	$(MAKE) -C frontend ci

# Agent-layer targets (guard, knowledge, pr-check, hooks-install, ...), generated from .ai/blueprint.json.
# Included last so `dev` stays the default target.
-include .ai/make/agent.mk
