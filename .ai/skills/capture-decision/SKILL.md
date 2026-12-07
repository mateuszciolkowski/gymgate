---
name: capture-decision
description: Use when, mid-task, you choose one approach or library over another, accept a constraint the user stated, reverse or contradict an earlier decision or accepted ADR, make a non-obvious trade-off on the user's behalf, or must proceed without an answer to a business or technical question (open question, unknown rule, missing value). Also when an answer arrives for an open question.
---

# Capture decision

Decisions are recorded as ADRs the moment they are made, with `status: accepted`. There is no proposed/approve step and you never stop to ask: the human sees every decision in the PR/MR under `## Decisions made` and objects in review. Unknowns go to open questions so work can continue.

Paths come from `.ai/config.json`: `paths.decisions` (default `docs/adr`); open questions live in `docs/open-questions.md`.

## Is it an ADR?

| ADR | No ADR |
|---|---|
| Library, storage, protocol or pattern chosen over an alternative | Renames, formatting, moving code |
| A constraint the user stated that future changes must keep | Following an existing ADR or convention |
| Reversing or contradicting an accepted ADR | Choices any reviewer would make the same way |
| A trade-off with a cost someone will later wonder about (per-process state, no retries, lossy format) | Implementation details local to one function |
| — | An unknown you are guessing at: that is an open question (below) |

## Before deciding: read what binds the paths

For each file you will change, run `bash .ai/hooks/knowledge-lookup.sh <file>` if it exists; otherwise grep the `paths:` front matter in `docs/adr/*.md`. Read every `status: accepted` ADR that matches. If your change contradicts one, write a superseding ADR (below). Never silently break an accepted ADR, and never rewrite its decision text.

## Writing an ADR

1. Number: take `Next free number` from `docs/adr/README.md`. Copy `docs/adr/TEMPLATE.md` to `docs/adr/NNNN-kebab-title.md`.
2. Front matter:
   - `paths: [..]` — inline list of the globs the decision governs (the code it constrains, not just the file you edited). Never leave it empty.
   - `owner` — the matching CODEOWNERS entry (`.github/CODEOWNERS` or `.gitlab/CODEOWNERS`).
   - `status: accepted`, `date` today.
3. Fill Context, Decision, Alternative considered (what you rejected and why), Consequences. The `**Guardrail:**` line names the concrete test, check or rule that keeps the decision true.
4. Index: add `| NNNN | [title](NNNN-kebab-title.md) |` to `docs/adr/README.md` and bump `Next free number`.
5. Commit with the code it governs. Note the ADR file name for `## Decisions made` in the PR/MR description (`finish-task` fills it; `pr-check` fails if an added ADR is missing there).

### Superseding (reversal or conflict)

Write the new ADR as above; its Context starts with `Supersedes [ADR NNNN](NNNN-old.md).` Then edit the old ADR in exactly two places:

- front matter `status: superseded`
- one line under its title: `Superseded by [ADR MMMM](MMMM-new.md).`

In the index, append `(superseded by MMMM)` to the old row. List both files under `## Decisions made`.

## Unknowns: open questions

When the task needs an answer nobody can give now (a fee, a limit, a business rule), do not stop and do not ask. Pick a safe interim value and record it:

1. Add `## OQ-<n> — <short question>` to `docs/open-questions.md` with the next unused number (never renumber), and all fields: `Status: open`, `Scope: code` (or `global` if no single place depends on it), `What we don't know`, `Why it matters`, `How to find out`, `Current interim decision`. One entry per independent unknown.
2. Put a `TODO(OQ-<n>)` comment at every place that depends on the interim decision.
3. Run `bash .ai/hooks/oq-check.sh` if it exists; it must pass. Continue the task.
4. Mention new entries in the PR/MR under `## Assumptions made without asking`.

When an answer arrives: write an ADR recording it, set the entry to `Status: resolved → ADR NNNN`, replace the interim value, remove every `TODO(OQ-<n>)` marker, run `oq-check.sh`.

## Boundaries

- Never ask the user mid-task whether to write an ADR or which option to take; decide, record, continue.
- Never push or open a PR/MR without the user's explicit confirmation in that moment.
