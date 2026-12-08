---
name: processes
description: Use when editing a file listed under `code:` in any `docs/processes/*/process.md`, or adding/changing an endpoint, a sync push operation, a workout status, an error response or an automatic backend step that a process uses, in either client or the backend.
---

# GymGate Business Processes

## Overview

**`docs/processes/<process-id>/` describes what the system lets the user do: a written
description, diagrams (one overview; for a long process also a stage diagram per **big stage** —
never one diagram per move), each in Polish and English, and e2e tests that walk every path of
the diagrams.** The three change **in the same change as the code** — not in a follow-up.

`docs/processes/README.md` holds the conventions (front matter, the `.diagram.toml` format and the
drawing rules in "How to draw a diagram", ids and `gg:` attributes, Postman request names). ADR
010. This skill tells you when and what to update.

## Before any change

1. Find the processes the change touches:
   `grep -l "<repo-relative path of the file>" docs/processes/*/process.md`. A new endpoint,
   push operation, status, error or automatic step belongs to the process whose `code:` files
   use it, even when the file you edit is not listed. A client file (`frontend/src/`,
   `mobile/src/`) belongs to the process whose step it drives.
2. Read that `process.md`, its `diagrams/*.diagram.toml` (look at the built `diagrams/pl/*.svg`)
   and its `e2e/<process-id>.postman_collection.json`, and `docs/processes/README.md`.

## When the behaviour changes, all three change

| Artifact | What to update |
|---|---|
| `process.md` | The plain story ("How it works, step by step") when what the user sees changes, and the rule in words, with its HTTP status and error — English first, then the same below `<!-- PL -->` (`make docs-check`). A new implementing file → `code:`; a new diagram → `diagrams:`. |
| `diagrams/<name>.diagram.toml` | The task, gateway or flow, every text in both languages; `endpoint`, `op`, `job`, `transition`, `external` on the task. A step in both clients is drawn in `lane.pwa` and `lane.app` (twin id `app.<id>`). Then `make processes-build` and commit the source with its four built files. **Never edit a `.bpmn` or an `.svg`.** |
| `e2e/<process-id>.postman_collection.json` | A request (with `pm.test` on the status code and on the business result) for every new task and every new branch, named `[<bpmn id> …] …`; fix the assertions whose outcome changed. A new path → a new top-level folder that registers its own user. |

A new refusal always gets a sentence in `process.md` and a request in the collection. It gets a
gateway branch in a diagram **only when it shapes the flow**.

## Drawing checklist

- [ ] I edited only the `.diagram.toml` and ran `make processes-build`.
- [ ] Every text has `pl` and `en`.
- [ ] Statuses are blue circles on one line, left to right.
- [ ] Every task is an instruction in plain words, at most about six, with what must be given.
- [ ] Lanes: `lane.pwa`, `lane.app`, `lane.system`; a lane with no step is left out.
- [ ] A step the e2e stack cannot run (mail link, real clock, the device itself) carries
      `external = "smtp|clock|device"` and `process.md` lists it as not covered.
- [ ] Every gateway is a real question ending in „?”, each flow out of it carries its answer.
- [ ] No API path, HTTP method, error code or field name in a label or annotation.
- [ ] At most two annotations; no two flows cross; one screen (1700×900).
- [ ] The overview has no refusals; a stage diagram only those that shape the flow.
- [ ] **I opened the `pl` and the `en` `.svg` and looked at them.**

A business fact nobody knows is never invented: it goes to `docs/open-questions.md`.

## Verify

```bash
make processes-build              # .diagram.toml -> pl/ and en/ .bpmn + .svg
make processes-check              # the guard: seconds, no stack
make e2e-up                       # once; safe to re-run
make e2e PROCESS=<process-id>     # the paths, through the real API
make e2e-down                     # when done
```

The guard compares routes, push operations, jobs, statuses and ids, refuses a technical label
and fails on a stale built file. **It cannot see a changed rule inside a step**: a green guard is
not "the docs are current".

## Conflicts

- **Code disagrees with the process docs** → the code is truth; fix `process.md`, the diagram and
  the collection.
- **English and Polish disagree** → English wins; fix the Polish half.
- **The guard is red after your change** → update the three artifacts. Never loosen the test or
  drop a `gg:` attribute to get it green.

## Red flags — stop and update the process

- "I updated `process.md` and the diagram — the collection can wait."
- "The guard is green, so the process is current."
- "The change is only in the PWA / only in the app." Draw and test the step in the lane of each
  client that has it, or record in `mobile/docs/DECYZJE.md` why one client does not.
- "The file I edited is not in `code:`, so no process is involved."
- "I will fix the `.bpmn` / `.svg` directly, it is one label."
- "The build passed, so the picture is fine." Open the `.svg`.
