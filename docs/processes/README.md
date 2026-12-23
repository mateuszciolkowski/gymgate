# Business processes

One folder per business process GymGate implements: a written description, diagrams of every
move the system allows, and end-to-end tests that walk every path of those diagrams through the
real HTTP API. A guard in `make check` fails when the three and the code disagree
(ADR [010](../adr/010-business-processes-bpmn-and-postman.md)).

```
docs/processes/
  README.md                       # this file
  local.postman_environment.json  # base URL of the local e2e stack, shared
  <process-id>/
    process.md                    # description (English, then Polish below <!-- PL -->) + front matter
    diagrams/
      <name>.diagram.toml         # the source of a diagram, both languages: the only diagram file anyone edits
      pl/<name>.bpmn  pl/<name>.svg   # built from it by `make processes-build`, committed
      en/<name>.bpmn  en/<name>.svg
    e2e/
      <process-id>.postman_collection.json   # the e2e tests of this process
```

`<name>` is `overview`, or `stage-<stage>` for a big stage of a long process.

## Processes

| Process | Description | Diagrams (en / pl) | Collection |
|---|---|---|---|
| Account and session | [`process.md`](account/process.md) | overview: [en](account/diagrams/en/overview.svg) / [pl](account/diagrams/pl/overview.svg) | [`account.postman_collection.json`](account/e2e/account.postman_collection.json) |
| Exercise catalogue | [`process.md`](exercise/process.md) | overview: [en](exercise/diagrams/en/overview.svg) / [pl](exercise/diagrams/pl/overview.svg) | [`exercise.postman_collection.json`](exercise/e2e/exercise.postman_collection.json) |
| Training plans | [`process.md`](plan/process.md) | overview: [en](plan/diagrams/en/overview.svg) / [pl](plan/diagrams/pl/overview.svg) | [`plan.postman_collection.json`](plan/e2e/plan.postman_collection.json) |
| Workout | [`process.md`](workout/process.md) | overview: [en](workout/diagrams/en/overview.svg) / [pl](workout/diagrams/pl/overview.svg) | [`workout.postman_collection.json`](workout/e2e/workout.postman_collection.json) |
| App sync | [`process.md`](sync/process.md) | overview: [en](sync/diagrams/en/overview.svg) / [pl](sync/diagrams/pl/overview.svg) | [`sync.postman_collection.json`](sync/e2e/sync.postman_collection.json) |
| Coach and trainee | [`process.md`](coach/process.md) | overview: [en](coach/diagrams/en/overview.svg) / [pl](coach/diagrams/pl/overview.svg) | [`coach.postman_collection.json`](coach/e2e/coach.postman_collection.json) |

## Reading a diagram

- A process has one **overview**, for anyone who is not a developer: the statuses, who does
  what, what must be given, what happens automatically. It fits one screen and leaves the
  refusals out.
- A long process adds **stage diagrams** (`stage-<stage>`) **for its big stages only**: one
  picture per stage, with the refusals that shape the flow there. **Never one diagram per
  move**, and no diagram of refusals alone: a rule that changes no path is a sentence with its
  error in `process.md` and a request in the collection.
- Every diagram exists in Polish and English, built from the same source: the same shapes in
  the same places, only the texts differ.
- A diagram shows only what happens **in the system**. Something done outside it (lifting the
  bar, opening a mail) is a text annotation, never a task.
- Lanes are the two clients and the system (ADR 006, two clients on one backend):
  **User (PWA)** (`lane.pwa`, REST calls), **User (app)** (`lane.app`, the native app: REST for
  the session, every write as an operation of a sync push) and **System (automatic)**
  (`lane.system`, what the backend does by itself). The same step done in both clients is drawn
  in both lanes.
- A blue circle is a status of the record. The same id in two diagrams of a process is the same
  step.

## Viewing and exporting a diagram

The `.svg` files under `diagrams/pl/` and `diagrams/en/` are the pictures: GitHub shows them, a
browser opens them, and they are the files to send to anyone. They are committed and always
current, because the guard fails when one is not what its `.diagram.toml` builds.

The `.bpmn` next to each is the same diagram as BPMN 2.0 XML with layout, for tools: the guard
reads it, and [Camunda Modeler](https://camunda.com/download/modeler/) or the viewer below open
it (read-only for us: a change made there is lost on the next build).

```bash
make setup             # once: the viewer's packages come from frontend/package-lock.json
make processes-view    # http://localhost:5174 - every docs/processes/<process-id>/diagrams/<lang>/*.bpmn, read-only
```

The viewer is optional: pick the language (PL / EN) and a diagram, scroll to zoom, drag to pan;
**PDF** opens the browser's print dialog and prints the whole diagram on one A4 landscape
sheet. The address keeps the choice (`#<lang>/<process-id>/<name>`). The page
(`frontend/processes/`) is a development tool with its own Vite root: it runs offline and is
not part of the PWA build.

## `process.md`

Front matter, read by the guard:

```yaml
---
id: workout                                        # the folder name
diagrams:                                          # every diagram by name, the overview first
  - overview                                       # = diagrams/overview.diagram.toml
collection: workout.postman_collection.json        # in e2e/, <id>.postman_collection.json
statuses: backend/prisma/schema.prisma:WorkoutStatus   # optional: the enum gg:transition moves between
code:                                              # the files that implement the process
  - backend/src/modules/workout/workout.service.ts
---
```

It is not parsed as YAML: only `key: value` lines, `- item` lists and ` #` comments. No quotes,
no nesting.

Body, English first, then the same content in Polish below a `<!-- PL -->` line (ADR 009,
`make docs-check`). Each language starts with a plain story, "How it works, step by step" /
"Jak to działa, krok po kroku": the statuses, who does what in which client, what must be given,
what happens automatically — no code names. The technical part follows: purpose, triggers, the
rules in words with their HTTP status and error, side effects (sync log, stats), what the e2e
tests do not cover and why, links to ADRs. A business fact nobody knows goes to
`docs/open-questions.md`; it is never invented.

Language: every diagram text is written in Polish **and** English. Postman request names are
Polish (the owner reads them). Ids, attributes and code stay English.

## How to draw a diagram

**Edit only `diagrams/<name>.diagram.toml`, then run `make processes-build`, then look at
`diagrams/pl/<name>.svg` and `diagrams/en/<name>.svg`.** Never edit a `.bpmn` or an `.svg` by
hand: the guard fails when one differs from what its source builds. The generator
(`scripts/processes/build_diagrams.py`, standard library only) draws the style; the rules say
what to put in.

### The source file

```toml
title = { pl = "Trening", en = "Workout" }   # the pool's name

lanes = [
  { id = "lane.pwa", name = { pl = "Użytkownik (PWA)", en = "User (PWA)" }, rows = 2 },   # rows: how many lines the lane has
]

nodes = [
  { id = "status.draft", kind = "status", label = { pl = "W trakcie", en = "In progress" }, lane = "lane.pwa", col = 0 },
  { id = "workout.complete", kind = "task", label = { pl = "Zakończ trening", en = "Finish the workout" }, lane = "lane.pwa", col = 1, endpoint = "PATCH /api/workouts/{id}", transition = "DRAFT->COMPLETED" },
  { id = "gw.has_sets", kind = "gateway", label = { pl = "Są zapisane serie?", en = "Any sets saved?" }, lane = "lane.pwa", col = 2 },
  { id = "end.no_sets", kind = "end", label = { pl = "Nie można zakończyć pustego treningu", en = "An empty workout cannot be finished" }, lane = "lane.pwa", col = 2, row = 1 },
  { id = "status.completed", kind = "status", label = { pl = "Zakończony", en = "Finished" }, lane = "lane.pwa", col = 3 },
  { id = "note.lift", kind = "annotation", for = "workout.complete", label = { pl = "Wcześniej, poza systemem: ćwiczysz.", en = "Before, outside the system: you train." }, lane = "lane.pwa", col = 1, row = 1 },
]

flows = [
  { from = "status.draft", to = "workout.complete" },
  { from = "workout.complete", to = "gw.has_sets" },
  { id = "flow.has_sets.yes", from = "gw.has_sets", to = "status.completed", label = { pl = "tak", en = "yes" } },
  { id = "flow.has_sets.no", from = "gw.has_sets", to = "end.no_sets", label = { pl = "nie", en = "no" } },
]
```

- **Two languages.** Every text (`title`, a lane's `name`, every `label`) is
  `{ pl = "…", en = "…" }`; the build refuses a text that misses either one. Both pictures
  share one geometry: a column is wide when the label is long in either language.
- **Grid.** A node stands in a lane, at `col` (counted over the whole diagram, from 0) and
  `row` (within its lane, from 0, default 0). A column is as wide as a task when it holds a
  task or a long label, narrow otherwise; an empty column is a narrow gap.
- **`kind`:** `status` (blue circle: a status of the record; drawn as a start, an intermediate
  or an end event by the flows it has), `start`, `end` (plain circles: a trigger, a refusal or
  another outcome), `task`, `gateway`, `annotation` and `datastore` (both need
  `for = "<node id>"`, the node they are tied to with a dotted line — in the same column or
  the same row; an annotation may `span` several columns).
- **`gg:` attributes** are plain keys of a task: `endpoint`, `op`, `job`, `transition`, and
  `external` on a task or a gateway (see "BPMN conventions").
- **Flows.** `id` is needed only where a request cites the flow (every flow that leaves a
  gateway); without one it becomes `flow.<from>.to.<to>`. A flow is a straight line when both
  ends share a row or a column, otherwise it turns once: `bend = "hv"` (sideways first, then
  up/down into the top or bottom of the target — the default) or `bend = "vh"` (up/down first,
  then sideways into its side — the default from a gateway). `bend = "up"` / `"down"` leaves
  the row, runs along its edge and comes back: a loop back, or a jump over the next node.
- The build stops with a message that names the file, the language and the element, and says
  what to do, when: a key is unknown, missing or of the wrong type; an id has characters other
  than `a-z 0-9 . _ -`; a label does not fit before its arrow or runs over the edge of its
  lane; two nodes share a cell; there are more than two annotations; the picture is larger
  than 1700×900 px.

### Rules

1. **Statuses are blue circles on one line, left to right** (the main path); a side status goes
   on the row below.
2. **A task is an instruction in plain words (Polish and English), at most about six words,
   with what must be given:** „Dodaj serię: podaj ciężar i powtórzenia”. The lane says who, so
   the label does not.
3. **Lanes:** `lane.pwa`, `lane.app`, `lane.system`, in that order. A lane with no step in the
   diagram is left out.
4. **A gateway is a real question, written as a question** („Trening z planu?”), and every flow
   out of it carries the answer: „tak” / „nie”, or a short one. No „co dalej?” hub with a fan
   of moves.
5. **No API path, HTTP method, error code or field name in a label or an annotation, and each
   language only in its own text.** They live in the `gg:` attributes, in the ids
   (`end.no_sets`) and in `process.md`. The guard refuses `/`, `_`, `POST`, `GET`, `PUT`,
   `PATCH`, `DELETE` in a label, in both languages.
6. **At most two annotations per diagram** (the build refuses a third), plain words, inside the
   lane, for what has no shape: a step outside the system, a shortcut left out of the overview.
7. **Flows are orthogonal and never cross.** If two would cross, move a node to another row or
   column. A gateway with a flow on its top gets its question on the left of that flow: leave
   the column before it empty.
8. **One screen:** at most 1700×900 px — the build refuses a larger picture — and about 20
   nodes. The build cannot judge the rest: look at both `.svg` before committing — every label
   readable, nothing overlapping, no flow through a shape.
9. **Overview:** the happy path and the choices of the user, no refusals. **Stage diagram:**
   one big stage, with only the refusals that shape the flow, each as an `end` whose label is a
   plain sentence. Never one diagram per move.
10. **The same step in two diagrams has the same id,** the same lane and the same `gg:`
    attributes (copy the line). The guard treats it as one step.

## BPMN conventions

They hold for the `.diagram.toml` (where they are written) and the `.bpmn` (where the guard
reads them).

- Element ids are English, stable and readable: `workout.complete`, `status.completed`,
  `gw.has_sets`, `flow.has_sets.no` (the flow of that gateway and its answer), `end.no_sets`
  (a refusal). Only `a-z 0-9 . _ -`. The app's twin of a PWA step gets the prefix `app.`
  (`app.workout.complete`). Labels are Polish in `pl/`, English in `en/`.
- Project attributes live in `xmlns:gg="https://gymgate.app/bpmn"` (in the source: the bare key
  on the task):

  | Attribute | On | Value |
  |---|---|---|
  | `gg:endpoint` | every task in `lane.pwa` or `lane.app` | `"METHOD /path"`, exactly as in `docs/api/openapi.yaml` |
  | `gg:op` | every task whose endpoint is `POST /api/sync/push` | the operation type, one of `op("…")` in `backend/src/modules/sync/sync.schema.ts` |
  | `gg:job` | every task in `lane.system` | `<file>:<function>`, e.g. `backend/src/modules/workout/workout.service.ts:completeWorkout` |
  | `gg:transition` | a task that moves a status | `"FROM->TO"` with the enum's values; several are separated by spaces |
  | `gg:external` | a task or a gateway the local e2e stack cannot run | what it needs: `smtp` (a link from a mail), `clock` (days on the real clock), `device` (only the app on a phone can do it) |

- `gg:external` is the only way a step goes without a request: the guard does not ask one for
  such a task, nor for the flows out of such a gateway. Everything else about the step is still
  checked. `process.md` lists every such step under what the e2e tests do not cover, with the
  reason. Do not use it for a step that is merely tedious to reach.
- A step outside the system is an `annotation` tied to the task it precedes or follows.

## Postman conventions

- One collection per process, `<process-id>/e2e/<process-id>.postman_collection.json` (v2.1),
  so a process can be imported and run on its own. `make e2e` finds it by that name;
  `collection:` in `process.md` names the same file for the guard. Its top-level folders are the
  paths through the diagram: the happy path, each error branch, the app's path.
- A request name starts with the BPMN ids it covers, in brackets, separated by spaces:
  `[workout.complete] Użytkownik kończy trening`. A request that covers a gateway branch also
  names the flow: `[gw.has_sets flow.has_sets.no] Zakończenie pustego treningu → 400`. A setup
  or verification request without a `[...]` prefix is allowed; the guard ignores it.
- Every request has `pm.test` assertions on the status code and on the business result, and
  stores the ids it creates in collection variables.
- Every path builds its own data through the API: it registers a new user with a unique e-mail
  (`e2e-{{$guid}}@gymgate.test`) and works as that user. Only the seeded global exercises and
  built-in plans are shared.
- The PWA's requests send `Authorization: Bearer {{token}}` from `POST /api/auth/login` or
  `/register`; the app's from `POST /api/auth/mobile/login` or `/mobile/register`. An app write
  is `POST /api/sync/push` with `deviceId` and one or more `ops`, and asserts the result of each
  operation.
- The login and registration routes are rate-limited per client address. The api trusts one
  proxy hop, so each top-level folder draws a new `client_ip` in its first request and every
  request sends `X-Forwarded-For: {{client_ip}}`: each path is a client of its own.

## Editing a process

Change, in the same change as the code: `process.md` (both languages), the diagrams and the
collection.

```bash
$EDITOR docs/processes/<process-id>/diagrams/<name>.diagram.toml   # the rules: "How to draw a diagram"
make processes-build                                  # writes pl/<name>.bpmn|.svg and en/<name>.bpmn|.svg
open docs/processes/<process-id>/diagrams/pl/<name>.svg   # look at both languages: rule 8
make processes-check                                  # the guard, seconds, no stack
make e2e PROCESS=<process-id>                         # the paths, through the real API
```

A new diagram is a new `diagrams/<name>.diagram.toml` and a new name under `diagrams:` in
`process.md`. Commit the source and the four built files together.

## Running the e2e tests

```bash
make e2e-up                     # build + start the e2e stack, migrate, seed (safe to re-run)
make e2e                        # every process, one collection after another; exit code 1 if any fails
make e2e PROCESS=workout        # one process, by its id (the folder name)
make e2e-down                   # stop the stack and delete its data
```

- The stack is its own compose project, `gymgate-e2e` (`infra/e2e/compose.e2e.yml`): its own
  postgres volume and the api built from `backend/`, nothing else. It never touches the local
  dev database or production, and reads no `.env`.
- The api runs with a fixed throwaway `JWT_SECRET` and no `RESEND_API_KEY`: a mail is written
  to the api's log, never sent. A step that needs the link from a mail is `gg:external = "smtp"`.
- `make e2e-up` seeds with `npm run seed` (global exercises, built-in plans).
- Newman runs from `NEWMAN_IMAGE` (root `Makefile`, pinned by digest) on the project's network
  and calls `http://api:3000`. Data stays between runs until `make e2e-down` — one more reason
  every path builds its own.

### In Postman

Import the collection of the process and `local.postman_environment.json` (the environment is
shared, import it once) and select the environment "GymGate — local e2e stack". With
`make e2e-up` done, the api answers on `http://localhost:13000` (`base_url`; another port:
`make e2e-up E2E_API_PORT=…` and the same value in the environment). After editing in Postman,
export the collection as v2.1 over the file in the repo, then run `make e2e PROCESS=<process-id>`
and the guard.

## What the guard checks

`scripts/processes/test_process_docs_sync.py` (`make processes-check`, part of `make check`), for
every `*/process.md`:

1. `id:` is the folder name; every name under `diagrams:` has its source
   `diagrams/<name>.diagram.toml` and its built `.bpmn` in every language; the collection is
   `e2e/<id>.postman_collection.json`, parses and is a Postman v2.1 collection; every path under
   `code:` exists.
2. Over all the diagrams of the process together: every task id and every outgoing flow id of
   every branching gateway is cited by at least one request in the collection — except a task
   or a gateway with `gg:external`; every id a request cites is in a diagram.
3. A task's `gg:endpoint` is a route of `docs/api/openapi.yaml`. A task whose endpoint is
   `POST /api/sync/push` names a `gg:op` the push schema accepts; `gg:op` goes with no other
   endpoint.
4. A task's lane is `lane.pwa` or `lane.app` (it then needs `gg:endpoint`; the PWA never
   pushes) or `lane.system` (it then needs `gg:job`).
5. With `statuses:`, every `gg:transition` moves between values of that enum, and every value
   is reached or left by one.
6. Every `gg:job` names a file of the repo that declares that function.
7. An id drawn in two diagrams is the same kind of element there, and a task has the same lane
   and the same `gg:` attributes in both.
8. Every `diagrams/<name>.diagram.toml` builds, its name is listed under `diagrams:`, and the
   committed `.bpmn` and `.svg` of every language are byte for byte what `make processes-build`
   writes.
9. No label and no annotation, in any language, carries `/`, `_` or an HTTP method.

Rules 2–7 read the Polish files: both languages are built from one source and share ids, lanes
and `gg:` attributes, so the English files get rules 1, 8 and 9.

Each failure reads `<process id>: <element id>: <what is wrong> — <what to do>`.

**What it cannot catch:** a changed rule *inside* a step — a limit that changes, a new
condition on an existing branch. Routes, operations, statuses and ids all stay the same, so the
guard stays green. Only an e2e assertion on that value catches it, and the habit of updating the
process when touching a file from its `code:` list. It also cannot judge a picture: crossings,
overlaps and wording are for the person who looks at the `.svg`.

---

<!-- PL -->

# Procesy biznesowe

Jeden folder na każdy proces biznesowy, który realizuje GymGate: opis słowny, diagramy każdego
ruchu, na który pozwala system, oraz testy end-to-end, które przechodzą każdą ścieżkę tych
diagramów przez prawdziwe API HTTP. Guard w `make check` pada, gdy te trzy rzeczy i kod się
rozjeżdżają (ADR [010](../adr/010-business-processes-bpmn-and-postman.md)).

```
docs/processes/
  README.md                       # this file
  local.postman_environment.json  # base URL of the local e2e stack, shared
  <process-id>/
    process.md                    # description (English, then Polish below <!-- PL -->) + front matter
    diagrams/
      <name>.diagram.toml         # the source of a diagram, both languages: the only diagram file anyone edits
      pl/<name>.bpmn  pl/<name>.svg   # built from it by `make processes-build`, committed
      en/<name>.bpmn  en/<name>.svg
    e2e/
      <process-id>.postman_collection.json   # the e2e tests of this process
```

`<name>` to `overview` albo `stage-<stage>` dla dużego etapu długiego procesu.

## Procesy

| Proces | Opis | Diagramy (en / pl) | Kolekcja |
|---|---|---|---|
| Konto i sesja | [`process.md`](account/process.md) | przegląd: [en](account/diagrams/en/overview.svg) / [pl](account/diagrams/pl/overview.svg); hasło: [en](account/diagrams/en/stage-password.svg) / [pl](account/diagrams/pl/stage-password.svg); profil i e-mail: [en](account/diagrams/en/stage-profile.svg) / [pl](account/diagrams/pl/stage-profile.svg) | [`account.postman_collection.json`](account/e2e/account.postman_collection.json) |
| Katalog ćwiczeń | [`process.md`](exercise/process.md) | przegląd: [en](exercise/diagrams/en/overview.svg) / [pl](exercise/diagrams/pl/overview.svg) | [`exercise.postman_collection.json`](exercise/e2e/exercise.postman_collection.json) |
| Plany treningowe | [`process.md`](plan/process.md) | przegląd: [en](plan/diagrams/en/overview.svg) / [pl](plan/diagrams/pl/overview.svg) | [`plan.postman_collection.json`](plan/e2e/plan.postman_collection.json) |
| Trening | [`process.md`](workout/process.md) | przegląd: [en](workout/diagrams/en/overview.svg) / [pl](workout/diagrams/pl/overview.svg); start i plan: [en](workout/diagrams/en/stage-start.svg) / [pl](workout/diagrams/pl/stage-start.svg); w trakcie: [en](workout/diagrams/en/stage-during.svg) / [pl](workout/diagrams/pl/stage-during.svg); zakończenie i statystyki: [en](workout/diagrams/en/stage-finish.svg) / [pl](workout/diagrams/pl/stage-finish.svg); po treningu: [en](workout/diagrams/en/stage-after.svg) / [pl](workout/diagrams/pl/stage-after.svg); powrót do treningu: [en](workout/diagrams/en/stage-reopen.svg) / [pl](workout/diagrams/pl/stage-reopen.svg) | [`workout.postman_collection.json`](workout/e2e/workout.postman_collection.json) |
| Synchronizacja aplikacji | [`process.md`](sync/process.md) | przegląd: [en](sync/diagrams/en/overview.svg) / [pl](sync/diagrams/pl/overview.svg); pobieranie: [en](sync/diagrams/en/stage-pull.svg) / [pl](sync/diagrams/pl/stage-pull.svg) | [`sync.postman_collection.json`](sync/e2e/sync.postman_collection.json) |
| Trener i podopieczny | [`process.md`](coach/process.md) | overview: [en](coach/diagrams/en/overview.svg) / [pl](coach/diagrams/pl/overview.svg) | [`coach.postman_collection.json`](coach/e2e/coach.postman_collection.json) |

## Jak czytać diagram

- Proces ma jeden **przegląd** dla każdego, kto nie jest programistą: statusy, kto co robi, co
  trzeba podać, co dzieje się samo. Mieści się na jednym ekranie i pomija odmowy.
- Długi proces dostaje **diagramy etapów** (`stage-<stage>`) **tylko dla dużych etapów**: jeden
  obraz na etap, z odmowami, które kształtują przepływ. **Nigdy jeden diagram na ruch** i nigdy
  diagram samych odmów: reguła, która nie zmienia ścieżki, to zdanie z błędem w `process.md` i
  request w kolekcji.
- Każdy diagram istnieje po polsku i po angielsku, zbudowany z tego samego źródła: te same
  kształty w tych samych miejscach, różnią się tylko teksty.
- Diagram pokazuje tylko to, co dzieje się **w systemie**. Coś robionego poza nim (podniesienie
  sztangi, otwarcie maila) to adnotacja tekstowa, nigdy zadanie.
- Torami są dwa klienty i system (ADR 006, dwa klienty na jednym backendzie): **Użytkownik
  (PWA)** (`lane.pwa`, wywołania REST), **Użytkownik (aplikacja)** (`lane.app`, aplikacja
  natywna: REST dla sesji, każdy zapis jako operacja pusha synchronizacji) i **System
  (automatycznie)** (`lane.system`, to, co backend robi sam). Ten sam krok wykonywany w obu
  klientach jest narysowany w obu torach.
- Niebieskie kółko to status rekordu. To samo id w dwóch diagramach procesu to ten sam krok.

## Oglądanie i eksport diagramu

Pliki `.svg` w `diagrams/pl/` i `diagrams/en/` to obrazy: GitHub je pokazuje, przeglądarka je
otwiera i to je wysyła się komukolwiek. Są commitowane i zawsze aktualne, bo guard pada, gdy
któryś nie jest tym, co buduje jego `.diagram.toml`.

`.bpmn` obok każdego to ten sam diagram jako BPMN 2.0 XML z układem, dla narzędzi: czyta go
guard, a [Camunda Modeler](https://camunda.com/download/modeler/) albo poniższa przeglądarka go
otwierają (dla nas tylko do odczytu: zmiana zrobiona tam ginie przy następnym buildzie).

```bash
make setup             # once: the viewer's packages come from frontend/package-lock.json
make processes-view    # http://localhost:5174 - every docs/processes/<process-id>/diagrams/<lang>/*.bpmn, read-only
```

Przeglądarka jest opcjonalna: wybierz język (PL / EN) i diagram, kółkiem przybliżasz, ciągnięciem
przesuwasz; **PDF** otwiera okno drukowania i drukuje cały diagram na jednej kartce A4 w
poziomie. Adres zapamiętuje wybór (`#<lang>/<process-id>/<name>`). Strona
(`frontend/processes/`) to narzędzie deweloperskie z własnym rootem Vite: działa offline i nie
jest częścią buildu PWA.

## `process.md`

Front matter, czytany przez guard:

```yaml
---
id: workout                                        # the folder name
diagrams:                                          # every diagram by name, the overview first
  - overview                                       # = diagrams/overview.diagram.toml
collection: workout.postman_collection.json        # in e2e/, <id>.postman_collection.json
statuses: backend/prisma/schema.prisma:WorkoutStatus   # optional: the enum gg:transition moves between
code:                                              # the files that implement the process
  - backend/src/modules/workout/workout.service.ts
---
```

To nie jest parsowane jako YAML: tylko linie `key: value`, listy `- item` i komentarze ` #`. Bez
cudzysłowów, bez zagnieżdżeń.

Treść: najpierw angielski, potem ta sama treść po polsku pod linią `<!-- PL -->` (ADR 009,
`make docs-check`). Każdy język zaczyna się prostą opowieścią „How it works, step by step” /
„Jak to działa, krok po kroku”: statusy, kto co robi w którym kliencie, co trzeba podać, co dzieje
się samo — bez nazw z kodu. Potem część techniczna: cel, wyzwalacze, reguły słowami ze statusem
HTTP i błędem, skutki uboczne (log synchronizacji, statystyki), czego testy e2e nie pokrywają i
dlaczego, linki do ADR-ów. Fakt biznesowy, którego nikt nie zna, trafia do
`docs/open-questions.md`; nigdy się go nie wymyśla.

Język: każdy tekst diagramu jest napisany po polsku **i** po angielsku. Nazwy requestów w
Postmanie są po polsku (czyta je właściciel). Id, atrybuty i kod zostają po angielsku.

## Jak rysować diagram

**Edytuj tylko `diagrams/<name>.diagram.toml`, potem uruchom `make processes-build`, potem
obejrzyj `diagrams/pl/<name>.svg` i `diagrams/en/<name>.svg`.** Nigdy nie edytuj ręcznie `.bpmn`
ani `.svg`: guard pada, gdy któryś różni się od tego, co buduje jego źródło. Generator
(`scripts/processes/build_diagrams.py`, tylko biblioteka standardowa) rysuje styl; reguły mówią,
co do niego włożyć.

### Plik źródłowy

```toml
title = { pl = "Trening", en = "Workout" }   # the pool's name

lanes = [
  { id = "lane.pwa", name = { pl = "Użytkownik (PWA)", en = "User (PWA)" }, rows = 2 },   # rows: how many lines the lane has
]

nodes = [
  { id = "status.draft", kind = "status", label = { pl = "W trakcie", en = "In progress" }, lane = "lane.pwa", col = 0 },
  { id = "workout.complete", kind = "task", label = { pl = "Zakończ trening", en = "Finish the workout" }, lane = "lane.pwa", col = 1, endpoint = "PATCH /api/workouts/{id}", transition = "DRAFT->COMPLETED" },
  { id = "gw.has_sets", kind = "gateway", label = { pl = "Są zapisane serie?", en = "Any sets saved?" }, lane = "lane.pwa", col = 2 },
  { id = "end.no_sets", kind = "end", label = { pl = "Nie można zakończyć pustego treningu", en = "An empty workout cannot be finished" }, lane = "lane.pwa", col = 2, row = 1 },
  { id = "status.completed", kind = "status", label = { pl = "Zakończony", en = "Finished" }, lane = "lane.pwa", col = 3 },
  { id = "note.lift", kind = "annotation", for = "workout.complete", label = { pl = "Wcześniej, poza systemem: ćwiczysz.", en = "Before, outside the system: you train." }, lane = "lane.pwa", col = 1, row = 1 },
]

flows = [
  { from = "status.draft", to = "workout.complete" },
  { from = "workout.complete", to = "gw.has_sets" },
  { id = "flow.has_sets.yes", from = "gw.has_sets", to = "status.completed", label = { pl = "tak", en = "yes" } },
  { id = "flow.has_sets.no", from = "gw.has_sets", to = "end.no_sets", label = { pl = "nie", en = "no" } },
]
```

- **Dwa języki.** Każdy tekst (`title`, `name` toru, każdy `label`) to `{ pl = "…", en = "…" }`;
  build odrzuca tekst bez któregoś z nich. Oba obrazy mają jedną geometrię: kolumna jest szeroka,
  gdy etykieta jest długa w którymkolwiek języku.
- **Siatka.** Węzeł stoi w torze, w `col` (liczonej przez cały diagram, od 0) i `row` (w obrębie
  toru, od 0, domyślnie 0). Kolumna jest szeroka jak zadanie, gdy zawiera zadanie albo długą
  etykietę, w przeciwnym razie wąska; pusta kolumna to wąska przerwa.
- **`kind`:** `status` (niebieskie kółko: status rekordu; rysowany jako zdarzenie startowe,
  pośrednie albo końcowe zależnie od przepływów), `start`, `end` (zwykłe kółka: wyzwalacz, odmowa
  albo inny wynik), `task`, `gateway`, `annotation` i `datastore` (oba wymagają
  `for = "<node id>"`, węzła, z którym łączy je kropkowana linia — w tej samej kolumnie albo
  wierszu; adnotacja może mieć `span` na kilka kolumn).
- **Atrybuty `gg:`** to zwykłe klucze zadania: `endpoint`, `op`, `job`, `transition` oraz
  `external` na zadaniu albo bramce (zobacz „Konwencje BPMN”).
- **Przepływy.** `id` jest potrzebne tylko tam, gdzie request cytuje przepływ (każdy przepływ
  wychodzący z bramki); bez niego staje się `flow.<from>.to.<to>`. Przepływ jest prostą linią,
  gdy oba końce mają wspólny wiersz albo kolumnę, inaczej skręca raz: `bend = "hv"` (najpierw w
  bok, potem w górę/dół w górę albo spód celu — domyślnie) albo `bend = "vh"` (najpierw w
  górę/dół, potem w bok — domyślnie z bramki). `bend = "up"` / `"down"` wychodzi z wiersza, biegnie
  wzdłuż jego krawędzi i wraca: pętla wstecz albo przeskok nad następnym węzłem.
- Build zatrzymuje się z komunikatem, który nazywa plik, język i element oraz mówi, co zrobić,
  gdy: klucz jest nieznany, brakuje go albo ma zły typ; id ma znaki inne niż `a-z 0-9 . _ -`;
  etykieta nie mieści się przed strzałką albo wychodzi poza krawędź toru; dwa węzły dzielą
  komórkę; adnotacji jest więcej niż dwie; obraz jest większy niż 1700×900 px.

### Reguły

1. **Statusy to niebieskie kółka w jednej linii, od lewej do prawej** (główna ścieżka); status
   boczny idzie do wiersza niżej.
2. **Zadanie to polecenie prostymi słowami (po polsku i po angielsku), najwyżej około sześciu
   słów, z tym, co trzeba podać:** „Dodaj serię: podaj ciężar i powtórzenia”. Tor mówi kto, więc
   etykieta tego nie mówi.
3. **Tory:** `lane.pwa`, `lane.app`, `lane.system`, w tej kolejności. Tor bez kroku w diagramie
   się pomija.
4. **Bramka to prawdziwe pytanie, zapisane jako pytanie** („Trening z planu?”), a każdy przepływ
   z niej niesie odpowiedź: „tak” / „nie” albo krótką inną. Żadnego węzła „co dalej?” z wachlarzem
   ruchów.
5. **Żadnej ścieżki API, metody HTTP, kodu błędu ani nazwy pola w etykiecie czy adnotacji, a każdy
   język tylko we własnym tekście.** Mieszkają w atrybutach `gg:`, w id (`end.no_sets`) i w
   `process.md`. Guard odrzuca `/`, `_`, `POST`, `GET`, `PUT`, `PATCH`, `DELETE` w etykiecie, w
   obu językach.
6. **Najwyżej dwie adnotacje na diagram** (build odrzuca trzecią), prostymi słowami, wewnątrz
   toru, dla tego, co nie ma kształtu: krok poza systemem, skrót pominięty w przeglądzie.
7. **Przepływy są ortogonalne i nigdy się nie krzyżują.** Jeśli dwa by się skrzyżowały, przesuń
   węzeł do innego wiersza albo kolumny. Bramka z przepływem na górze dostaje pytanie po lewej
   stronie tego przepływu: zostaw kolumnę przed nią pustą.
8. **Jeden ekran:** najwyżej 1700×900 px — build odrzuca większy obraz — i około 20 węzłów. Build
   nie oceni reszty: obejrzyj oba `.svg` przed commitem — każda etykieta czytelna, nic na siebie
   nie zachodzi, żaden przepływ nie przechodzi przez kształt.
9. **Przegląd:** szczęśliwa ścieżka i wybory użytkownika, bez odmów. **Diagram etapu:** jeden duży
   etap, tylko z odmowami, które kształtują przepływ, każda jako `end` z etykietą będącą prostym
   zdaniem. Nigdy jeden diagram na ruch.
10. **Ten sam krok w dwóch diagramach ma to samo id,** ten sam tor i te same atrybuty `gg:`
    (skopiuj linię). Guard traktuje go jako jeden krok.

## Konwencje BPMN

Obowiązują w `.diagram.toml` (gdzie się je pisze) i w `.bpmn` (gdzie czyta je guard).

- Id elementów są angielskie, stabilne i czytelne: `workout.complete`, `status.completed`,
  `gw.has_sets`, `flow.has_sets.no` (przepływ tej bramki i jego odpowiedź), `end.no_sets`
  (odmowa). Tylko `a-z 0-9 . _ -`. Bliźniak kroku PWA w aplikacji dostaje przedrostek `app.`
  (`app.workout.complete`). Etykiety są polskie w `pl/`, angielskie w `en/`.
- Atrybuty projektu mieszkają w `xmlns:gg="https://gymgate.app/bpmn"` (w źródle: goły klucz na
  zadaniu):

  | Atrybut | Na | Wartość |
  |---|---|---|
  | `gg:endpoint` | każde zadanie w `lane.pwa` albo `lane.app` | `"METHOD /path"`, dokładnie jak w `docs/api/openapi.yaml` |
  | `gg:op` | każde zadanie, którego endpoint to `POST /api/sync/push` | typ operacji, jeden z `op("…")` w `backend/src/modules/sync/sync.schema.ts` |
  | `gg:job` | każde zadanie w `lane.system` | `<file>:<function>`, np. `backend/src/modules/workout/workout.service.ts:completeWorkout` |
  | `gg:transition` | zadanie, które zmienia status | `"FROM->TO"` z wartościami enuma; kilka oddziela się spacjami |
  | `gg:external` | zadanie albo bramka, których lokalny stack e2e nie wykona | czego potrzebuje: `smtp` (link z maila), `clock` (dni na prawdziwym zegarze), `device` (zrobi to tylko aplikacja na telefonie) |

- `gg:external` to jedyny sposób, żeby krok obszedł się bez requestu: guard nie żąda go dla
  takiego zadania ani dla przepływów z takiej bramki. Wszystko inne w kroku jest nadal
  sprawdzane. `process.md` wymienia każdy taki krok w tym, czego testy e2e nie pokrywają, z
  powodem. Nie używaj go dla kroku, do którego po prostu żmudnie dojść.
- Krok poza systemem to `annotation` powiązana z zadaniem, które poprzedza albo po którym
  następuje.

## Konwencje Postmana

- Jedna kolekcja na proces, `<process-id>/e2e/<process-id>.postman_collection.json` (v2.1), żeby
  proces dało się zaimportować i uruchomić osobno. `make e2e` znajduje ją po tej nazwie;
  `collection:` w `process.md` wskazuje ten sam plik guardowi. Foldery najwyższego poziomu to
  ścieżki przez diagram: szczęśliwa ścieżka, każda gałąź błędu, ścieżka aplikacji.
- Nazwa requestu zaczyna się od id BPMN, które pokrywa, w nawiasach, oddzielonych spacjami:
  `[workout.complete] Użytkownik kończy trening`. Request pokrywający gałąź bramki nazywa też
  przepływ: `[gw.has_sets flow.has_sets.no] Zakończenie pustego treningu → 400`. Request
  przygotowujący albo weryfikujący bez przedrostka `[...]` jest dozwolony; guard go pomija.
- Każdy request ma asercje `pm.test` na kod statusu i na wynik biznesowy oraz zapisuje id, które
  tworzy, w zmiennych kolekcji.
- Każda ścieżka buduje własne dane przez API: rejestruje nowego użytkownika z unikalnym e-mailem
  (`e2e-{{$guid}}@gymgate.test`) i działa jako on. Wspólne są tylko zasiane globalne ćwiczenia i
  wbudowane plany.
- Requesty PWA wysyłają `Authorization: Bearer {{token}}` z `POST /api/auth/login` albo
  `/register`; requesty aplikacji z `POST /api/auth/mobile/login` albo `/mobile/register`. Zapis
  aplikacji to `POST /api/sync/push` z `deviceId` i jedną lub kilkoma `ops`, z asercją wyniku
  każdej operacji.
- Trasy logowania i rejestracji mają limit na adres klienta. Api ufa jednemu przeskokowi proxy,
  więc każdy folder najwyższego poziomu losuje nowe `client_ip` w pierwszym requeście, a każdy
  request wysyła `X-Forwarded-For: {{client_ip}}`: każda ścieżka jest osobnym klientem.

## Zmiana procesu

Zmieniasz, w tej samej zmianie co kod: `process.md` (oba języki), diagramy i kolekcję.

```bash
$EDITOR docs/processes/<process-id>/diagrams/<name>.diagram.toml   # the rules: "How to draw a diagram"
make processes-build                                  # writes pl/<name>.bpmn|.svg and en/<name>.bpmn|.svg
open docs/processes/<process-id>/diagrams/pl/<name>.svg   # look at both languages: rule 8
make processes-check                                  # the guard, seconds, no stack
make e2e PROCESS=<process-id>                         # the paths, through the real API
```

Nowy diagram to nowy `diagrams/<name>.diagram.toml` i nowa nazwa pod `diagrams:` w `process.md`.
Źródło i cztery zbudowane pliki commitujesz razem.

## Uruchamianie testów e2e

```bash
make e2e-up                     # build + start the e2e stack, migrate, seed (safe to re-run)
make e2e                        # every process, one collection after another; exit code 1 if any fails
make e2e PROCESS=workout        # one process, by its id (the folder name)
make e2e-down                   # stop the stack and delete its data
```

- Stack to osobny projekt compose, `gymgate-e2e` (`infra/e2e/compose.e2e.yml`): własny wolumen
  postgresa i api zbudowane z `backend/`, nic więcej. Nigdy nie dotyka lokalnej bazy dev ani
  produkcji i nie czyta `.env`.
- Api działa ze stałym, jednorazowym `JWT_SECRET` i bez `RESEND_API_KEY`: mail trafia do logu
  api, nigdy nie jest wysyłany. Krok, który potrzebuje linku z maila, ma `gg:external = "smtp"`.
- `make e2e-up` zasiewa bazę przez `npm run seed` (globalne ćwiczenia, wbudowane plany).
- Newman działa z `NEWMAN_IMAGE` (główny `Makefile`, przypięty po digest) w sieci projektu i woła
  `http://api:3000`. Dane zostają między uruchomieniami aż do `make e2e-down` — kolejny powód, by
  każda ścieżka budowała własne.

### W Postmanie

Zaimportuj kolekcję procesu i `local.postman_environment.json` (środowisko jest wspólne,
importujesz raz) i wybierz środowisko „GymGate — local e2e stack”. Po `make e2e-up` api
odpowiada na `http://localhost:13000` (`base_url`; inny port: `make e2e-up E2E_API_PORT=…` i ta
sama wartość w środowisku). Po edycji w Postmanie wyeksportuj kolekcję jako v2.1 na plik w repo,
potem uruchom `make e2e PROCESS=<process-id>` i guard.

## Co sprawdza guard

`scripts/processes/test_process_docs_sync.py` (`make processes-check`, część `make check`), dla
każdego `*/process.md`:

1. `id:` to nazwa folderu; każda nazwa pod `diagrams:` ma źródło `diagrams/<name>.diagram.toml`
   i zbudowany `.bpmn` w każdym języku; kolekcja to `e2e/<id>.postman_collection.json`, parsuje
   się i jest kolekcją Postman v2.1; każda ścieżka pod `code:` istnieje.
2. Po wszystkich diagramach procesu razem: każde id zadania i każde id przepływu wychodzącego z
   rozgałęziającej bramki cytuje co najmniej jeden request kolekcji — poza zadaniem albo bramką z
   `gg:external`; każde id cytowane przez request jest w diagramie.
3. `gg:endpoint` zadania to trasa z `docs/api/openapi.yaml`. Zadanie, którego endpoint to
   `POST /api/sync/push`, podaje `gg:op` akceptowany przez schemat pusha; `gg:op` nie idzie z
   żadnym innym endpointem.
4. Tor zadania to `lane.pwa` albo `lane.app` (wtedy potrzebuje `gg:endpoint`; PWA nigdy nie
   pushuje) albo `lane.system` (wtedy potrzebuje `gg:job`).
5. Z `statuses:` każde `gg:transition` przechodzi między wartościami tego enuma, a do każdej
   wartości prowadzi albo z niej wychodzi jakieś przejście.
6. Każdy `gg:job` wskazuje plik repo, który deklaruje tę funkcję.
7. Id narysowane w dwóch diagramach jest tam tym samym rodzajem elementu, a zadanie ma w obu ten
   sam tor i te same atrybuty `gg:`.
8. Każdy `diagrams/<name>.diagram.toml` się buduje, jego nazwa jest pod `diagrams:`, a
   commitowane `.bpmn` i `.svg` każdego języka są bajt w bajt tym, co pisze `make processes-build`.
9. Żadna etykieta ani adnotacja, w żadnym języku, nie zawiera `/`, `_` ani metody HTTP.

Reguły 2–7 czytają pliki polskie: oba języki są budowane z jednego źródła i dzielą id, tory i
atrybuty `gg:`, więc pliki angielskie dostają reguły 1, 8 i 9.

Każdy błąd ma postać `<process id>: <element id>: <what is wrong> — <what to do>`.

**Czego nie wyłapie:** zmienionej reguły *wewnątrz* kroku — zmienionego limitu, nowego warunku na
istniejącej gałęzi. Trasy, operacje, statusy i id zostają te same, więc guard zostaje zielony.
Wyłapie to tylko asercja e2e na tej wartości i nawyk aktualizowania procesu przy zmianie pliku z
jego listy `code:`. Nie oceni też obrazu: skrzyżowania, nakładanie się i sformułowania ocenia
osoba, która ogląda `.svg`.
