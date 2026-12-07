---
name: audit-repo
description: Use when asked to audit, assess, review or health-check the repository as a whole, when a repo was just adopted or onboarded, or when someone asks "what should we fix first" or how ready the repo is for agents.
---

# Audit repo

An audit is **read-only**. The one file you write is `docs/audit/YYYY-MM-DD.md` (today's date; if it exists, overwrite it). You never fix, refactor, install, remove a secret or add a test during an audit, even when the fix looks trivial: the report is the deliverable, and the user decides what to fix. You do not ask questions mid-audit; write down what you could not verify.

Paths come from `.ai/config.json` (`paths.*`, `readingOrder`); guard rules from `.ai/guards.txt`.

## Steps

1. **Snapshot** the tree before anything else: `git status --short > "$(git rev-parse --absolute-git-dir)/audit-before.txt"`. Changes already there are the user's work; you never touch them.
2. **Read** the entry points in `readingOrder`, `.ai/config.json`, `.ai/guards.txt`, manifests (`package.json`, `pyproject.toml`, `go.mod`, ...), CI config, then the code.
3. **Scan** for each finding category below. Find line numbers with `grep -n` (or `git grep -n`); never estimate them.
4. **Check agent readiness** item by item (table below), by looking for the file or config, not by assuming.
5. **Write** `docs/audit/YYYY-MM-DD.md` in the exact shape below.
6. **Verify:** `git status --short | diff "$(git rev-parse --absolute-git-dir)/audit-before.txt" -` may show only `docs/audit/YYYY-MM-DD.md` as new. A path that changed during the audit and is not in the snapshot: undo your change to it (`git checkout -- <path>` for a tracked file, delete an untracked file you created). Never revert, stash or clean a path that is in the snapshot.
7. **Report** to the user: the path of the report and the `## Fix first (ordered)` list. Do not commit unless asked; never push.

## What to look for

| Category | Typical evidence |
|---|---|
| Secrets in code or history | literal keys/tokens/passwords (`sk_`, `AKIA`, `password =`, `-----BEGIN`), committed `.env` |
| Untested code | a source module with no test that imports or exercises it |
| Broken gates | `make check`/scripts that reference missing files, tools or configs |
| Unsafe input handling | request bodies used without validation, string-built SQL or shell |
| Docs drift | paths named in `AGENTS.md`, `readingOrder` or `.ai/guards.txt` that do not exist |
| Fragile areas | time/date math, money math, concurrency, retries without idempotency |

**Secrets in the report:** cite `path:line` and at most the first 4 characters of the value followed by `…` (e.g. `sk_t…`). Never copy a secret's value into the report: it gets committed and shared.

Severity: **Critical** = exploitable or data-losing now (any secret in code counts, even a test key: it teaches the pattern and may be real elsewhere). **Risks** = everything else worth fixing.

## Report shape

Exactly these sections, in this order. Every finding is one bullet that starts with its evidence as `path:line` (a whole-file finding, like a missing test, uses `path`). An empty section is `None`.

```markdown
# Audit YYYY-MM-DD

## Critical
- `src/payments.ts:2` — hard-coded API key (`sk_t…`); move to env, rotate.

## Risks
- `src/fines.ts` — no test covers `lateFee` (day math, cap at book price).

## Fix first (ordered)
1. <finding> — why first (one line). Ordered by risk times effort; Critical items first.

## Suggested guards
- `<glob> -> <doc>` co-change rule for `.ai/guards.txt`, or a ratchet / CI check, each with the finding it prevents.

## Suggested area notes
- `<area>` — what a note in `docs/areas/` should explain (how it works, what is fragile), with the evidence path.

## Agent readiness
- ✅ lint — `package.json:3` script `lint`
- ❌ devcontainer — no `.devcontainer/`
```

`## Agent readiness` lists these nine items, in this order, each ✅ or ❌ followed by its evidence (the file and line that proves ✅, or what is missing for ❌):

| Item | ✅ when |
|---|---|
| lint | a lint command exists and its config is present |
| typecheck | a typecheck command exists and its config is present (`tsconfig.json`, `mypy`, ...) |
| tests | a test command exists and tests exist |
| CI | a pipeline runs on PR/MR (`.github/workflows/*.yml`, `.gitlab-ci.yml`) |
| required checks / branch protection | evidence in the repo (rulesets, docs); otherwise ❌ "not verifiable from the repo, check settings" |
| CODEOWNERS | `.github/CODEOWNERS`, `CODEOWNERS` or `.gitlab/CODEOWNERS` |
| PR template | `.github/pull_request_template.md` or `.gitlab/merge_request_templates/` |
| devcontainer | `.devcontainer/devcontainer.json` |
| `.env.example` | `.env.example` at the root or per component |

## Red flags: stop

- A secret value (more than 4 characters of it) in the report.
- About to revert, stash or clean a change that was there before the audit.
- About to edit anything outside `docs/audit/` ("it's a one-line fix", "I'll just move the key to env").
- A finding without `path:line` or `path`.
- A file name other than `docs/audit/YYYY-MM-DD.md`, or sections renamed, merged or added.
