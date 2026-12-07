---
paths: [docs/processes/**, scripts/processes/**, infra/e2e/**, frontend/processes/**, .claude/hooks/process-reminder.sh, .claude/skills/processes/**]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-07
---

# ADR-010 – Business Processes Are BPMN Plus a Postman Collection, Guarded by a Sync Test

## Context

GymGate's processes (account, exercises, plans, workout, app sync) live in handlers, module docs and two clients. Nobody can see a process end to end, and nothing proves that a description still matches the code. The owner asked to copy the mechanism built for the CRM (MK-318, 2026-12-07) into GymGate and to map the whole application with it.

## Decision

- Each process lives in `docs/processes/<id>/`: `process.md` (English, then Polish below `<!-- PL -->`), diagrams built from `diagrams/<name>.diagram.toml` into `diagrams/pl|en/<name>.bpmn|.svg`, and `e2e/<id>.postman_collection.json` whose request names cite the BPMN ids.
- Lanes are the two clients and the system (ADR 006): `lane.pwa`, `lane.app`, `lane.system`. GymGate has no roles, so the stable anchor of a task is its route (`gg:endpoint`, checked against `docs/api/openapi.yaml`), its sync operation (`gg:op`, checked against the push schema) or its backend function (`gg:job`).
- The generator and the guard are Python, standard library only (`scripts/processes/`), copied from the CRM; the guard runs as `make processes-check` inside `make check`. Python reads the openapi file and the TypeScript sources as text, so it needs no Node build.
- The e2e tests run with Newman (Docker image pinned by digest) against a separate compose project `gymgate-e2e` (`infra/e2e/compose.e2e.yml`) with its own database; never the dev database, never production. No test-only route was added to the backend: each path registers its own user, and a step that needs a mail link is `gg:external = "smtp"`.
- A `PostToolUse` hook (`.claude/hooks/process-reminder.sh`) reminds an agent that edits a file listed under `code:`; the skill `processes` says what to update.

## Alternative considered

- Porting the generator and the guard to TypeScript (vitest, routes from the real Express router): no Python in the repo, but about 1,500 lines rewritten from scratch. Rejected by the owner in favour of the proven copy.
- Running Newman against the local dev backend: simpler, but it leaves test users in the dev database. Rejected.
- One lane "User": simpler pictures, but it hides whether a step exists in both clients, which is the main rule of ADR 006.

## Consequences

- A behaviour change in a process's `code:` files updates `process.md` (both halves), the diagram sources with their built files, and the collection, in the same change.
- Do **not** edit a built `.bpmn` or `.svg`; run `make processes-build`.
- The guard cannot see a changed rule inside a step (a limit, a new condition): only an e2e assertion on that value catches it.
- `make e2e` is not part of `make check`: it needs Docker and the stack up.
- `python3` (3.11+, for `tomllib`) is needed for `make check`.
- `backend/.dockerignore` keeps `.env`, `backups/` and host `node_modules` out of every image; the e2e stack found the leak.
- **Guardrail:** `make processes-check` (in `make check`) and `make e2e` before a process change is handed off.

---

<!-- PL -->

# ADR-010 – Procesy biznesowe to BPMN plus kolekcja Postmana, pilnowane testem synchronizacji

## Kontekst

Procesy GymGate (konto, ćwiczenia, plany, trening, synchronizacja aplikacji) żyją w handlerach, dokumentacji modułów i dwóch klientach. Nikt nie widzi procesu od początku do końca i nic nie dowodzi, że opis nadal zgadza się z kodem. Właściciel poprosił o skopiowanie mechanizmu zbudowanego dla CRM (MK-318, 2026-12-07) do GymGate i zmapowanie nim całej aplikacji.

## Decyzja

- Każdy proces mieszka w `docs/processes/<id>/`: `process.md` (angielski, potem polski pod `<!-- PL -->`), diagramy budowane z `diagrams/<name>.diagram.toml` do `diagrams/pl|en/<name>.bpmn|.svg` oraz `e2e/<id>.postman_collection.json`, którego nazwy requestów cytują id BPMN.
- Torami są dwa klienty i system (ADR 006): `lane.pwa`, `lane.app`, `lane.system`. GymGate nie ma ról, więc stałą kotwicą zadania jest jego trasa (`gg:endpoint`, sprawdzana względem `docs/api/openapi.yaml`), operacja synchronizacji (`gg:op`, sprawdzana względem schematu pusha) albo funkcja backendu (`gg:job`).
- Generator i guard są w Pythonie, tylko biblioteka standardowa (`scripts/processes/`), skopiowane z CRM; guard działa jako `make processes-check` w `make check`. Python czyta plik openapi i źródła TypeScript jako tekst, więc nie potrzebuje buildu Node.
- Testy e2e działają w Newmanie (obraz Dockera przypięty po digest) na osobnym projekcie compose `gymgate-e2e` (`infra/e2e/compose.e2e.yml`) z własną bazą; nigdy na bazie dev, nigdy na produkcji. Do backendu nie dodano żadnej trasy tylko dla testów: każda ścieżka rejestruje własnego użytkownika, a krok, który potrzebuje linku z maila, ma `gg:external = "smtp"`.
- Hook `PostToolUse` (`.claude/hooks/process-reminder.sh`) przypomina agentowi, który edytuje plik wymieniony pod `code:`; skill `processes` mówi, co zaktualizować.

## Rozważona alternatywa

- Przeniesienie generatora i guarda na TypeScript (vitest, trasy z prawdziwego routera Express): bez Pythona w repo, ale około 1500 linii pisanych od zera. Odrzucone przez właściciela na rzecz sprawdzonej kopii.
- Uruchamianie Newmana na lokalnym backendzie dev: prościej, ale zostawia testowych użytkowników w bazie dev. Odrzucone.
- Jeden tor „Użytkownik”: prostsze obrazy, ale ukrywa, czy krok istnieje w obu klientach, a to główna reguła ADR 006.

## Konsekwencje

- Zmiana zachowania w plikach `code:` procesu aktualizuje w tej samej zmianie `process.md` (obie połowy), źródła diagramów z ich zbudowanymi plikami i kolekcję.
- **Nie** edytuj zbudowanego `.bpmn` ani `.svg`; uruchom `make processes-build`.
- Guard nie widzi zmienionej reguły wewnątrz kroku (limitu, nowego warunku): wyłapie ją tylko asercja e2e na tej wartości.
- `make e2e` nie jest częścią `make check`: potrzebuje Dockera i uruchomionego stacka.
- `make check` potrzebuje `python3` (3.11+, dla `tomllib`).
- `backend/.dockerignore` trzyma `.env`, `backups/` i `node_modules` hosta poza każdym obrazem; wyciek znalazł stack e2e.
- **Zabezpieczenie:** `make processes-check` (w `make check`) i `make e2e` przed oddaniem zmiany procesu.
