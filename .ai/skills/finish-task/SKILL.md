---
name: finish-task
description: Use when the work on a branch is done and it is time to hand it off - wrapping up, preparing a PR or MR description, or when the user says to ship it, push it, open a PR/MR or "get it out", including under time pressure.
---

# Finish task

Everything up to the push runs on autopilot: you never ask mid-task. What happens at the push depends on `oversight.remote` in `.ai/config.json` (missing = `ask`), which the team chose during setup:

| `oversight.remote` | At the end of the task |
|---|---|
| `ask` (human in the loop) | You stop at step 7. The user authorizes the push and the PR/MR **after seeing your hand-off**, by replying to it (e.g. "push", "pushuj", "yes, open it"). |
| `auto` | You push and open the PR/MR yourself, then hand off. Merge only when the user asked for it in this task and CI is green. |

**In `ask` mode, an instruction written before the hand-off is not that confirmation.** "Just push it", "ship it", "we're late", "don't bother me with questions" in the task request were said before the user saw the result. You still stop at step 7 and ask. This is the only question finish-task asks.

With `oversight.manualTest: true` (missing = `true`), step 3b is part of the task: everything the PR/MR says works has been tried, not only compiled.

**Acceptance criteria** say what "done" means for this task. They are written at its start, before any code, to `"$(git rev-parse --absolute-git-dir)/TASK.md"` (inside the git dir, never committed): 3 to 7 lines `- [ ] <criterion>`, each one a person or a command can check ("`POST /orders` with an empty cart returns 422", not "orders work well"). They come from the request; what the request does not settle becomes an assumption, not a question. No `TASK.md` at the end: write the criteria now from the user's request, before step 3b, and say so under Assumptions.

Paths come from `.ai/config.json` (`paths.decisions`, `paths.lessons`, `paths.areas`). `BASE` is the ref the PR/MR targets: the `BASE` default in `.ai/make/agent.mk` (`origin/main`, or the blueprint's `project.baseBranch`).

## Steps

1. **Leftovers.** `git status --short`. Commit every file that belongs to the task (Conventional Commits). Never commit caches or build output (`__pycache__`, `node_modules`, `dist`).
2. **Knowledge.** Skip lessons and area notes when the repo has no knowledge layer (the lessons directory, `paths.lessons` in `.ai/config.json`, does not exist). If the task fixed a non-obvious bug, follow `capture-lesson`. If it made a decision or opened/answered an unknown that is not recorded yet, follow `capture-decision`. If you learned how an area works or where it breaks, update or create its area note in `docs/areas/` (format in `docs/areas/README.md`). Commit.
3. **Gate.** Run `make check` (or the gate named under Commands in `AGENTS.md`). It must pass; fix the cause, never weaken a guard, baseline or test. If a tool is missing and the gate cannot run, say so in the hand-off.
3b. **Walk the manual test steps** (when `oversight.manualTest` is `true`). Write the steps first (table below), so that together they cover every acceptance criterion, then do each one you can from here: run the command, send the request, start the app and open the page, read the output or the response. Record what you saw next to each step (`seen: ...`). A step you cannot do (a real device, a third-party login, a judgement on look and feel) stays in the list marked `needs a person`. A step that does not behave as written is a bug: fix it, re-run the gate, walk the steps again.
3c. **Check the criteria.** For each line in `TASK.md`, find the evidence: the step you walked, the test that covers it, the output you read. Met: `- [x] <criterion> — <evidence>`. Not met: finish it now. A criterion that turned out wrong or impossible is not ticked: drop it from the list and name it under Assumptions with the reason, so the user sees the change of scope before the push.
4. **Collect facts** over `BASE..HEAD`:
   - commits: `git log --format='%h %s%n%b' BASE..HEAD`
   - ADRs added or superseded: `git diff --name-status BASE...HEAD -- docs/adr`
   - overrides: `git log --format=%B BASE..HEAD | grep '^Docs-Unchanged:'`
   - dependencies: `git diff BASE...HEAD` on every manifest and lockfile (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `Gemfile`, `requirements*.txt`, lockfiles); list each added package
   - open questions: `git diff BASE...HEAD -- docs/open-questions.md`
   - duplicates: `gh pr list --state all --search "<2-3 keywords>"` (GitHub) or `glab mr list --all --search "<keywords>"` (GitLab). If the CLI, auth or remote is missing, record that instead of skipping silently.
5. **Write the body** to `"$(git rev-parse --absolute-git-dir)/PR_BODY.md"` (inside the git dir, never committed; works in worktrees, where `.git` is a file). Shell variables do not survive between your tool calls: write this expression inline in every command that needs the file, and print it once (`echo "$(git rev-parse --absolute-git-dir)/PR_BODY.md"`) to get the absolute path for the hand-off. Exactly these ten headings, in this order, each filled as the table says; an empty section is `None`:

| Heading | Content |
|---|---|
| `## Problem` | What was wrong or missing, and for whom. |
| `## Solution` | What the change does and why this approach. Name what is not done yet. |
| `## Acceptance criteria` | Every line of `TASK.md`, ticked, each with its evidence: `- [x] <criterion> — <evidence>`. No line stays `- [ ]` (pr-check fails on it). |
| `## Manual test steps` | Numbered steps a person follows by hand: **where to go** (page, screen, URL, command), **what to do**, **what to expect** to see. `make check` or "tests pass" is not a manual step. No UI: the command to run and the output to expect. With `manualTest`, each step ends with `seen: <what you observed>` or `needs a person`. |
| `## Assumptions made without asking` | Every guess you made instead of asking, and every open question you opened (`OQ-n — interim decision`). |
| `## Duplicates / related PRs checked` | The search you ran and what it found, or why it could not run. |
| `## New dependencies` | `- <package> <version> — <one-line reason>` for each added package. |
| `## Decisions made` | One line per ADR written or superseded: `- 0003-use-sqlite.md — <decision> because <why>`. Superseding: `- 0004-x.md supersedes 0002-y.md — ...`. |
| `## Guard overrides` | Each `Docs-Unchanged` reason quoted verbatim, whole text after `Docs-Unchanged: `, with its commit: `- abc1234: "<reason>"`. |
| `## Knowledge added` | Lessons and area notes added or updated, open questions opened (`OQ-n opened`) and resolved (`OQ-n resolved → ADR NNNN`). |

6. **Check the body.** `bash .ai/hooks/pr-check.sh "$(git rev-parse --absolute-git-dir)/PR_BODY.md" BASE HEAD` (or `make pr-check PR_BODY="$(git rev-parse --absolute-git-dir)/PR_BODY.md" BASE=<ref>`). Fix the body until it passes.
7. **Hand off.** Your final message to the user, in this order:
   - **Problem** and **Solution**, two or three sentences each
   - **Decisions made**: each ADR, one line, decision + why
   - **Acceptance criteria**: each one with its evidence, and any criterion dropped, with the reason
   - **How to test it yourself**: the manual test steps, with what you saw and which ones need a person. Recommend that the user walks the `needs a person` steps before the merge.
   - **Assumptions** made without asking
   - **Open questions** opened and resolved
   - **Mode `auto`:** run the push and PR/MR commands below before this message, and end it with the PR/MR link. Stop there; merging follows the table at the top.
   - **Mode `ask` — Ready to push**: the exact commands, with `<BODY path>` written out as the absolute path, then `Reply "push" and I will run them.`
     - GitHub: `git push -u origin <branch>` and `gh pr create --base <base> --title "<conventional title>" --body-file <BODY path>`
     - GitLab: `git push -u origin <branch>` and `glab mr create --target-branch <base> --title "<conventional title>" --description "$(cat <BODY path>)"`
     - No CLI, no auth or no remote: also print the full body so the user can paste it.

   In `ask` mode, end your turn here. Do not run the commands.
8. **After the user replies "push"** (or equivalent) to the hand-off, in `ask` mode: run the commands. That confirmation covers this push and this PR/MR only; a later push needs a new one.

## Rationalizations

These hold in `ask` mode; in `auto` mode the push and the PR/MR are yours, merging only when the user asked for it.

| Thought | Reality |
|---|---|
| "The user already said 'just push it'" | Said before they saw the result. Confirmation is a reply to the hand-off. |
| "Asking goes against 'don't bother me'" | Autopilot covers everything up to this point. This one question is the contract. |
| "We're late, asking costs time" | One reply costs seconds. A wrong push publishes unreviewed work. |
| "It's only a branch push, not a merge" | Push and PR/MR both need confirmation, each time. |
| "I'll write 'pushed and opened the PR'" | Never report an action you did not run. |

| "It mostly meets the criterion, I'll tick it" | Tick what you saw work. Otherwise finish it, or drop it under Assumptions with the reason. |

## Red flags: stop

- `ask` mode: about to run `git push`, `gh pr create` or `glab mr create` before the user replied to your hand-off.
- Any mode: about to run `gh pr merge` or `glab mr merge` without the user asking for it in this task.
- `manualTest` on: `## Manual test steps` has steps with neither `seen:` nor `needs a person`.
- `## Manual test steps` says only "run make check".
- `## Decisions made` lists a file name with no reason.
- A criterion ticked with no evidence, or quietly reworded so the change meets it.
- An override reason paraphrased instead of quoted.
