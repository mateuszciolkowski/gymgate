"""Reads docs/processes/ and reports where a process's diagrams, its Postman collection and the
code disagree. Pure helpers for `test_process_docs_sync.py`; the rules are numbered as in
docs/processes/README.md ("What the guard checks", ADR 010). Standard library only: the backend
is TypeScript, so routes come from docs/api/openapi.yaml (kept in step with the routes by the
doc guard), sync operations from the push schema and jobs from the source files.
"""

import json
import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from build_diagrams import FOLDER, LANGS, NAMESPACE, SUFFIX, outputs

MODEL = "{http://www.omg.org/spec/BPMN/20100524/MODEL}"
GG = f"{{{NAMESPACE}}}"
# Every gateway that branches; a parallel one takes all its flows, so it has no branch to test.
GATEWAYS = {"exclusiveGateway", "inclusiveGateway", "complexGateway", "eventBasedGateway"}
# What a label must not carry: an API path, an HTTP method, a code name (`reason_required`).
TECHNICAL = re.compile(r"[/_]|\b(POST|GET|PUT|PATCH|DELETE)\b")
E2E = "e2e"  # <process>/e2e/<id>.postman_collection.json
OPENAPI = "docs/api/openapi.yaml"
# The native app writes through one route: every write is an operation of a push (ADR 006).
PUSH, PUSH_SCHEMA = "POST /api/sync/push", "backend/src/modules/sync/sync.schema.ts"
# Two clients, one backend: a lane per client, plus what the system does by itself.
PWA, APP, SYSTEM = "lane.pwa", "lane.app", "lane.system"
# A step or a gateway the local e2e stack cannot run (it needs SMTP, days to pass on the real
# clock, or the device itself) carries gg:external: no request has to cite it.
EXTERNAL = "external"


@dataclass(frozen=True)
class Process:
    id: str  # the folder name
    named: str  # `id:` of the front matter
    dir: Path
    diagrams: tuple[str, ...]  # diagram names, the overview first: diagrams/<lang>/<name>.bpmn
    collection: Path
    statuses: str | None  # `<file>:<enum>`: the statuses gg:transition moves between
    code: tuple[str, ...]

    def built(self, lang: str, suffix: str = ".bpmn") -> list[Path]:
        """The built files of the listed diagrams in one language."""
        return [self.dir / FOLDER / lang / f"{name}{suffix}" for name in self.diagrams]


@dataclass(frozen=True)
class Bpmn:
    tasks: dict[str, dict[str, str]]  # id -> its gg:* attributes (bare names) + "lane"
    gateway_flows: set[str]
    kinds: dict[str, str]  # id -> the element: "task", "sequenceFlow", "event", ...
    labels: dict[str, str]  # id -> its name, or the text of an annotation


def _front_matter(path: Path) -> dict[str, list[str]]:
    """The `key: value` lines and `- item` lists between the two `---` lines. Not YAML: no
    nesting, no quoting; ` #` starts a comment."""
    data: dict[str, list[str]] = {}
    key = ""
    parts = path.read_text(encoding="utf-8").split("---", 2)
    if len(parts) < 3 or parts[0].strip():
        raise ValueError(f"{path}: no front matter between two `---` lines at the top")
    for raw in parts[1].splitlines():
        line = raw.split(" #")[0].strip()
        if line.startswith("- "):
            if not key:
                raise ValueError(f"{path}: the front matter has a `- item` before any key")
            data[key].append(line[2:].strip())
        elif line:
            key, _, value = line.partition(":")
            data[key] = [value.strip()] if value.strip() else []
    return data


def load_processes(root: Path) -> list[Process]:
    """One `Process` per `<root>/*/process.md`."""
    result = []
    for path in sorted(root.glob("*/process.md")):
        data = _front_matter(path)
        missing = [k for k in ("id", "diagrams", "collection") if not data.get(k)]
        if missing:
            raise ValueError(f"{path}: the front matter lacks {missing}")
        result.append(
            Process(
                id=path.parent.name,
                named=data["id"][0],
                dir=path.parent,
                diagrams=tuple(data["diagrams"]),
                collection=path.parent / E2E / data["collection"][0],
                statuses=next(iter(data.get("statuses", [])), None),
                code=tuple(data.get("code", [])),
            )
        )
    return result


def parse_bpmn(path: Path) -> Bpmn:
    root = ET.parse(path).getroot()  # our own generated file, never outside input
    lane_of = {
        ref.text.strip(): lane.get("id", "")
        for lane in root.iter(f"{MODEL}lane")
        for ref in lane.findall(f"{MODEL}flowNodeRef")
        if ref.text
    }
    model = [e for e in root.iter() if e.tag.startswith(MODEL) and e.get("id")]
    kind = {e.get("id", ""): e.tag.removeprefix(MODEL) for e in model}
    labels = {
        e.get("id", ""): e.get("name") or e.findtext(f"{MODEL}text") or ""
        for e in model
        if e.get("name") or e.findtext(f"{MODEL}text")
    }
    tasks = {
        e.get("id", ""): {k.removeprefix(GG): v for k, v in e.attrib.items() if k.startswith(GG)}
        | {"lane": lane_of.get(e.get("id", ""), "")}
        for e in model
        if e.tag.removeprefix(MODEL).lower().endswith("task")
    }
    external = {e.get("id", "") for e in model if e.get(f"{GG}{EXTERNAL}")}
    flows = {
        e.get("id", "")
        for e in model
        if kind[e.get("id", "")] == "sequenceFlow"
        and kind.get(e.get("sourceRef", "")) in GATEWAYS
        and e.get("sourceRef", "") not in external
    }
    # A status is a start, an intermediate or an end event, by where it stands in a diagram.
    kinds = {i: "event" if k.endswith("Event") else k for i, k in kind.items()}
    return Bpmn(tasks=tasks, gateway_flows=flows, kinds=kinds, labels=labels)


def _technical(name: str, bpmn: Bpmn) -> list[tuple[str, str]]:
    """Rule 9: the labels of one built diagram that carry a code name."""
    return [
        (
            i,
            f'its label "{label}" in {name} carries an API path, an HTTP method or a code '
            "name — write plain words; those live in gg:* attributes, ids and process.md",
        )
        for i, label in bpmn.labels.items()
        if TECHNICAL.search(label)
    ]


def _union(diagrams: dict[str, Bpmn]) -> tuple[Bpmn, list[tuple[str, str]]]:
    """Rule 7: the diagrams of one process as one, and the ids that two of them draw differently."""
    whole = Bpmn(tasks={}, gateway_flows=set(), kinds={}, labels={})
    drawn_in: dict[str, str] = {}
    found = []
    for name, bpmn in diagrams.items():
        for i, kind in bpmn.kinds.items():
            first = drawn_in.setdefault(i, name)
            if first != name and (kind, bpmn.tasks.get(i)) != (whole.kinds[i], whole.tasks.get(i)):
                found.append(
                    (
                        i,
                        f"differs between {first} and {name} — the same id is the same step: "
                        "give it the same kind, lane and gg:* attributes, or another id",
                    )
                )
        whole.tasks.update(bpmn.tasks)
        whole.gateway_flows.update(bpmn.gateway_flows)
        whole.kinds.update(bpmn.kinds)
        found += _technical(name, bpmn)
    return whole, found


def _built(process: Process) -> list[tuple[str, str]]:
    """Rule 8: a `.diagram.toml` is listed, and its .bpmn and .svg in every language are what it
    builds."""
    found = []
    for source in sorted((process.dir / FOLDER).glob(f"*{SUFFIX}")):
        try:
            built = outputs(source)
        except (ValueError, KeyError, TypeError) as error:
            found.append((source.name, f"cannot be built: {error} — fix the file"))
            continue
        name = source.name.removesuffix(SUFFIX)
        if name not in process.diagrams:
            found.append((name, f"is built from {source.name}, but is not under diagrams: — list it"))
            continue
        for path, content in built.items():
            if not path.exists() or path.read_text(encoding="utf-8") != content:
                found.append(
                    (
                        f"{path.parent.name}/{path.name}",
                        f"is not what {source.name} builds — run `make processes-build` and "
                        "commit the result (never edit a .bpmn or .svg by hand)",
                    )
                )
    return found


def _requests(item: dict[str, Any]) -> list[str]:
    """The names of every request under a collection item, at any depth."""
    own = [item["name"]] if "request" in item else []
    return own + [name for sub in item.get("item", []) for name in _requests(sub)]


def cited_ids(collection: Path) -> set[str] | None:
    """The BPMN ids in the `[...]` prefix of every request of the collection file; None when
    the file is not a Postman collection."""
    try:
        names = _requests(json.loads(collection.read_text(encoding="utf-8")))
    except (ValueError, TypeError, KeyError, AttributeError):
        return None
    return {i for name in names for m in [re.match(r"\[([^\]]*)\]", name)] if m for i in m[1].split()}


def _schema(collection: Path) -> str:
    return str(json.loads(collection.read_text(encoding="utf-8")).get("info", {}).get("schema"))


def api_routes(repo: Path) -> set[str]:
    """`"METHOD /path"` of every route in docs/api/openapi.yaml (two-space path keys, four-space
    method keys: the layout of that file)."""
    routes, path = set(), ""
    for line in (repo / OPENAPI).read_text(encoding="utf-8").splitlines():
        if m := re.match(r"  (/\S*):\s*$", line):
            path = m[1]
        elif path and (m := re.match(r"    (get|post|put|patch|delete):\s*$", line)):
            routes.add(f"{m[1].upper()} {path}")
        elif re.match(r"\S", line):
            path = ""  # a new top-level key: the paths are over
    return routes


def push_ops(repo: Path) -> set[str]:
    """The operation types `POST /api/sync/push` accepts: every `op("<type>", ...)` of its schema."""
    return set(re.findall(r'\bop\(\s*"([^"]+)"', (repo / PUSH_SCHEMA).read_text(encoding="utf-8")))


def _job(repo: Path, ref: str) -> bool:
    """`<file>:<name>` names a file of the repo that declares `name` (function, const or method)."""
    file, _, name = ref.partition(":")
    path = repo / file
    return bool(name) and path.is_file() and bool(
        re.search(rf"\b(function\s+{name}\b|const\s+{name}\s*=|\b{name}\s*\()", path.read_text(encoding="utf-8"))
    )


def _enum(repo: Path, ref: str) -> set[str] | None:
    """The values of `enum <name> { ... }` in `<file>:<name>` (a Prisma or TS enum), or None."""
    file, _, name = ref.partition(":")
    path = repo / file
    if not path.is_file() or not (m := re.search(rf"enum\s+{name}\s*\{{([^}}]*)\}}", path.read_text(encoding="utf-8"))):
        return None
    return set(re.findall(r"^\s*([A-Za-z_]\w*)", re.sub(r"//.*", "", m[1]), re.M))


def _statuses(repo: Path, ref: str, bpmn: Bpmn) -> list[tuple[str, str]]:
    """Rule 5: every gg:transition moves between values of the enum, and every value is reached
    or left by one."""
    values = _enum(repo, ref)
    if values is None:
        return [(ref, "statuses: is not `<file>:<enum>` of an enum in the repo — fix it in process.md")]
    found, used = [], set()
    for task, attrs in bpmn.tasks.items():
        for edge in attrs.get("transition", "").split():
            a, _, b = edge.partition("->")
            used |= {a, b}
            if not {a, b} <= values:
                found.append((task, f'gg:transition="{edge}" names a status that {ref} lacks — fix it'))
    found += [
        (ref, f"{v} is a status no gg:transition reaches or leaves — draw the move, or drop the value")
        for v in sorted(values - used)
    ]
    return found


def _task(task: str, attrs: dict[str, str], repo: Path, routes: set[str], ops: set[str]) -> list[tuple[str, str]]:
    """Rules 3, 4 and 6 for one task."""
    lane, endpoint, op, job = attrs["lane"], attrs.get("endpoint", ""), attrs.get("op", ""), attrs.get("job", "")
    found = []
    if lane == SYSTEM:
        if not job:
            found.append(f"a {SYSTEM} task has no gg:job — name its `<file>:<function>`")
    elif lane in (PWA, APP):
        if not endpoint:
            found.append(f"a task in {lane} needs gg:endpoint — add the route it calls")
    else:
        found.append(f'its lane is "{lane}" — put it in {PWA}, {APP} or {SYSTEM}')
    if endpoint and endpoint not in routes:
        found.append(f'gg:endpoint="{endpoint}" is not a route of {OPENAPI} — write it as there')
    if lane == PWA and endpoint == PUSH:
        found.append(f"the PWA never pushes sync operations — {PUSH} belongs to {APP}")
    if endpoint == PUSH and op not in ops:
        found.append(f'a push needs gg:op, one of the types in {PUSH_SCHEMA}; it says "{op}" — fix it')
    if op and endpoint != PUSH:
        found.append(f"gg:op is only for {PUSH} — drop it or fix gg:endpoint")
    if job and not _job(repo, job):
        found.append(f'gg:job="{job}" is not `<file>:<function>` declared in the repo — fix the name')
    return [(task, text) for text in found]


def problems(process: Process, repo: Path) -> list[str]:
    """Every disagreement, as `<process id>: <element id>: <what is wrong> — <what to do>`."""
    found = [
        (path, "process.md lists it under code:, but the file does not exist — fix the path")
        for path in process.code
        if not (repo / path).exists()
    ]
    if process.named != process.id:
        found.append(("process.md", f"says id: {process.named}, but its folder is {process.id} — make it id: {process.id}"))
    expected = f"{process.id}.postman_collection.json"
    cited = None
    if process.collection.name != expected:
        found.append(
            (process.collection.name, f"process.md names it as collection:, but `make e2e` runs {expected} — rename the file and the line")
        )
    elif (cited := cited_ids(process.collection) if process.collection.exists() else None) is None:
        wrong = "is not a Postman collection" if process.collection.exists() else "does not exist"
        found.append((expected, f"process.md names it as collection:, but it {wrong} — add it, export it again as v2.1 or fix the name"))
    elif "/v2.1." not in _schema(process.collection):
        found.append((expected, "its info.schema is not Postman v2.1 — export it again as Collection v2.1"))
    found += _built(process)
    sources = {p.name.removesuffix(SUFFIX) for p in (process.dir / FOLDER).glob(f"*{SUFFIX}")}
    found += [
        (
            name,
            f"process.md lists it under diagrams:, but {FOLDER}/{name}{SUFFIX} does not exist — "
            "write that source and run `make processes-build`",
        )
        for name in process.diagrams
        if name not in sources
    ]
    if any(not path.exists() for lang in LANGS for path in process.built(lang)):
        return [f"{process.id}: {element}: {text}" for element, text in found]
    # The rules read the first language; the other ones have the same ids and structure (they
    # are built from the same source) and only their labels are checked.
    main, *others = LANGS
    bpmn, differing = _union({path.name: parse_bpmn(path) for path in process.built(main)})
    found += differing
    for lang in others:
        for path in process.built(lang):
            found += _technical(f"{lang}/{path.name}", parse_bpmn(path))
    if cited is not None:
        found += [
            (i, f'no request in {process.collection.name} cites it — add one named "[{i}] …"')
            for i in sorted(({t for t, a in bpmn.tasks.items() if EXTERNAL not in a} | bpmn.gateway_flows) - cited)
        ]
        found += [
            (i, "a request cites it, but no diagram of the process has it — fix the request name")
            for i in sorted(cited - set(bpmn.kinds))
        ]
    routes, ops = api_routes(repo), push_ops(repo)
    for task, attrs in bpmn.tasks.items():
        found += _task(task, attrs, repo, routes, ops)
    if process.statuses:
        found += _statuses(repo, process.statuses, bpmn)
    return [f"{process.id}: {element}: {text}" for element, text in found]
