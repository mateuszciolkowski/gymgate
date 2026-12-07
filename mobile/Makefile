.PHONY: help setup dev lint typecheck test check ci

# Needs Node 24 (Expo SDK 58); backend/ and frontend/ stay on Node 20.

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

setup: ## Install dependencies from the lockfile
	npm ci

dev: ## Start Metro for the dev client
	npm start

lint: ## expo lint
	npm run lint

typecheck: ## TypeScript type-check without emitting
	npm run typecheck

test: ## Run all tests (jest)
	npm test

check: typecheck lint test ## Full verification: type-check + lint + tests

# ── CI (mirrors .github/workflows/mobile-ci.yml step for step) ────────────────

ci: ## npm ci + typecheck + lint + test
	npm ci
	npm run typecheck
	npm run lint
	npm test
