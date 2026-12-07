---
name: capture-lesson
description: Use when you have just fixed a bug whose cause was not obvious from the symptom (race, ordering, caching, timezone, config, environment, a wrong assumption) or that took real investigation, before moving on or finishing the task. Also when the Stop hook says "Consider capture-lesson".
---

# Capture lesson

A lesson keeps the next agent from repeating a mistake. It is indexed by `paths`, so it is shown automatically when someone edits the code where the bug lived. Lessons are not covered by doc co-change guards; nothing forces you to write one, which is why this skill exists.

Paths come from `.ai/config.json` (`paths.lessons`, default `docs/lessons`).

## Write one or skip?

| Write a lesson | Skip |
|---|---|
| The symptom pointed somewhere other than the cause | Typo, wording, formatting |
| Concurrency, ordering, caching, time, encoding, config or environment bug | Obvious one-liner whose diff explains itself |
| You had to reproduce, bisect or add logging to find it | Failing test told you exactly what and where |
| The same mistake is easy to make again nearby | Rename, dependency bump, pure refactor |

When in doubt and the fix took more than one attempt, write it. Never ask the user whether to write it.

## Steps

1. Copy `docs/lessons/TEMPLATE.md` to `docs/lessons/YYYY-MM-DD-kebab-title.md` (today's date).
2. Front matter `paths: [..]` = inline list of globs for where the bug lived (the file or directory you fixed), not where the symptom showed. Set `owner` (from CODEOWNERS or the component owner) and `date`.
3. Fill every section, short and concrete:
   - **Symptom** — what was observed, in the words of the report.
   - **Root cause** — the mechanism, not "a bug in X".
   - **Fix** — what changed and why it works; name its ceiling if it has one.
   - **How to detect next time** — the test, check or signal that catches it (name the test file if you added one).
4. Add a row to the index in `docs/lessons/README.md`: `| YYYY-MM-DD | [title](file.md) |`.
5. Commit it with the fix or right after it (`docs: lesson <title>`). If `make knowledge` exists, run it.
6. List the lesson under `## Knowledge added` in the PR/MR description (`finish-task` collects it). Do not push or open a PR/MR without the user's explicit confirmation.
