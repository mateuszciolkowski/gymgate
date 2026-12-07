"""Build every docs/processes/<id>/diagrams/<name>.diagram.toml into
diagrams/<lang>/<name>.bpmn and diagrams/<lang>/<name>.svg, once per language (make
processes-build).

The .toml is the only file a person or an agent edits: lanes, nodes on a grid, flows, and every
text in Polish and in English. This script turns the grid into coordinates and writes BPMN 2.0
with layout and a picture in the same style. The ids and the grid are shared, so the two
language versions differ in their texts only. Standard library only, and the same input always
gives the same bytes: the guard (`scripts/processes/test_process_docs_sync.py`) fails when a committed .bpmn
or .svg is not what this script writes. The format is described in docs/processes/README.md
("How to draw a diagram").
"""

import re
import sys
import textwrap
import tomllib
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape, quoteattr

DOCS = Path(__file__).resolve().parents[2] / "docs" / "processes"
SUFFIX = ".diagram.toml"
FOLDER = "diagrams"  # <process>/diagrams/<name>.diagram.toml -> <process>/diagrams/<lang>/
LANGS = ("pl", "en")  # every text of a diagram is written in each; the first is the guard's
# The grid: a column is WIDE when it holds a task or a long label, a row is one line of a lane.
WIDE, NARROW, ROW = 164, 96, 140
LEFT, TOP = 80, 15  # column 0 starts after the pool title and the lane name (30 px each)
DETOUR = ROW // 2 - 8  # how far an "up"/"down" flow leaves its row
SIZE = {"task": (150, 70), "gateway": (50, 50), "datastore": (50, 50)}
EVENTS = ("start", "status", "end")
NOTES = ("annotation", "datastore")  # tied to a node with `for`, not part of the flow
KINDS = ("task", "gateway", *EVENTS, *NOTES)
# The `gg:` attributes of a task (docs/processes/README.md, "BPMN conventions"). `external` names
# what a step needs that the local e2e stack does not have (smtp, clock, device): the guard does
# not ask a request for it.
ATTRS = ("endpoint", "op", "job", "transition", "external")
# Every key of the file with its type; a key not listed here is refused (a typo such as
# `flow = [...]` would otherwise silently draw nothing).
# A text (`title`, `name`, `label`) is a table with one string per language of LANGS.
TOP_KEYS: dict[str, type] = {"title": dict, "lanes": list, "nodes": list, "flows": list}
LANE_KEYS: dict[str, type] = {"id": str, "name": dict, "rows": int}
NODE_KEYS: dict[str, type] = {
    "id": str,
    "kind": str,
    "label": dict,
    "lane": str,
    "col": int,
    "row": int,
    "span": int,
    "for": str,
    **dict.fromkeys(ATTRS, str),
}
FLOW_KEYS: dict[str, type] = {"id": str, "from": str, "to": str, "label": dict, "bend": str}
TEXTS = ("title", "name", "label")
BOTH = ", ".join(f'{code} = "…"' for code in LANGS)  # the hint of a text's error
ID = re.compile(r"[a-z0-9._-]+")  # an id is written into the XML as it is
MAX_ANNOTATIONS = 2
MAX_WIDTH, MAX_HEIGHT = 1700, 900  # one screen
BENDS = ("hv", "vh", "up", "down")
LONG_LABEL = 32  # characters; a longer label of an event or a gateway needs a WIDE column
NAMESPACE = "https://gymgate.app/bpmn"  # of the gg: attributes
INK, BLUE, BLUE_FILL = "#22242a", "#1e3a8a", "#dbeafe"
Point = tuple[int, int]


@dataclass
class Label:
    x: int
    y: int
    w: int
    lines: list[str]
    anchor: str = "middle"  # start | middle | end: where the text sits in the box

    @property
    def h(self) -> int:
        return 13 * len(self.lines) + 1


@dataclass
class Node:
    id: str
    kind: str
    label: str
    lane: str
    col: int
    row: int
    span: int
    of: str  # `for`: the node an annotation or a data store belongs to
    attrs: dict[str, str]
    longest: int = 0  # the length of its longest label over LANGS: the column is as wide for all
    x: int = 0  # centre
    y: int = 0
    w: int = 36
    h: int = 36
    tag: str = ""
    text: Label | None = None

    def edge(self, dx: int, dy: int) -> Point:
        return self.x + dx * self.w // 2, self.y + dy * self.h // 2


@dataclass
class Flow:
    id: str
    src: str
    dst: str
    label: str
    bend: str
    points: list[Point] = field(default_factory=list)
    text: Label | None = None


@dataclass
class Diagram:
    name: str
    title: str
    lanes: list[tuple[str, str, int, int]]  # id, name, top, height
    nodes: dict[str, Node]
    flows: list[Flow]
    width: int = 0
    height: int = 0


def _wrap(text: str, width: int, size: float = 5.7) -> list[str]:
    return textwrap.wrap(text, max(8, int(width / size)), break_long_words=False) or [""]


def _sign(value: int) -> int:
    return (value > 0) - (value < 0)


def _route(flow: Flow, s: Node, t: Node) -> list[Point]:
    """Orthogonal, at most one elbow; "up"/"down" leave the row and come back (two elbows)."""
    dx, dy = _sign(t.x - s.x), _sign(t.y - s.y)
    if flow.bend in ("up", "down"):
        d = -1 if flow.bend == "up" else 1
        y = s.y + d * DETOUR
        return [s.edge(0, d), (s.x, y), (t.x, y), t.edge(0, d)]
    if dy == 0:
        return [s.edge(dx, 0), t.edge(-dx, 0)]
    if dx == 0:
        return [s.edge(0, dy), t.edge(0, -dy)]
    if flow.bend == "hv":
        return [s.edge(dx, 0), (t.x, s.y), t.edge(0, -dy)]
    return [s.edge(0, dy), (s.x, t.y), t.edge(-dx, 0)]


def _flow_label(flow: Flow) -> Label | None:
    """Beside a flow that leaves up or down; over the first horizontal stretch of one that
    leaves sideways or turns once, so the answers of one gateway never stack. None when that
    stretch is too short for the text."""
    width = 6 * len(flow.label) + 4
    (x0, y0), (x1, y1) = flow.points[0], flow.points[1]
    if x0 == x1 and len(flow.points) != 3:  # straight up or down, or a detour
        return Label(x0 + 8, y0 + (7 if y1 > y0 else -21), width, [flow.label], "start")
    (x, y), (end, _) = (x0, y0), (x1, y1)
    if x0 == x1:  # turns once: the label goes after the elbow
        (x, y), (end, _) = (x1, y1), flow.points[2]
    if abs(end - x) < width + 6:
        return None
    if end > x:
        return Label(x + 8, y - 17, width, [flow.label], "start")
    return Label(x - 8 - width, y - 17, width, [flow.label], "end")  # leftwards: ends at the node


def load(path: Path, lang: str = LANGS[0]) -> Diagram:
    """The diagram of a .diagram.toml in one language, laid out. Raises ValueError naming what
    to fix."""

    def bad(text: str) -> ValueError:
        return ValueError(f"{path} ({lang}): {text}")

    def checked(raw: Any, what: str, keys: dict[str, type], required: tuple[str, ...]) -> Any:
        """`raw` as a table with only `keys`, each of its type, and every `required` one."""
        if not isinstance(raw, dict):
            raise bad(f"{what} is not a table {{ ... }} — write it as in docs/processes/README.md")
        name = f"{what.split(' #')[0]} {raw['id']!r}" if isinstance(raw.get("id"), str) else what
        if unknown := sorted(set(raw) - set(keys)):
            raise bad(f"{name}: unknown keys {unknown} — allowed: {sorted(keys)}")
        if missing := [key for key in required if key not in raw]:
            raise bad(f"{name}: no {missing} — add it")
        for key, value in raw.items():
            # bool is an int in Python, never one here
            if not isinstance(value, keys[key]) or isinstance(value, bool):
                raise bad(f"{name}: {key} = {value!r} is not {keys[key].__name__} — fix its type")
        for key in ("id", "from", "to", "for", "lane"):
            if key in raw and key in keys and not ID.fullmatch(raw[key]):
                raise bad(
                    f"{name}: {key} = {raw[key]!r} — an id is made of a-z, 0-9, '.', '_', '-'"
                )
        for key in TEXTS:
            if key in raw and key in keys:
                text = raw[key]
                if set(text) != set(LANGS) or not all(
                    isinstance(t, str) and t.strip() for t in text.values()
                ):
                    raise bad(
                        f"{name}: {key} needs a text in every language — write {key} = {{ {BOTH} }}"
                    )
        return raw

    try:
        data = checked(tomllib.loads(path.read_text(encoding="utf-8")), "the file", TOP_KEYS, ())
    except tomllib.TOMLDecodeError as error:
        raise bad(f"is not valid TOML: {error} — fix the syntax") from error
    lanes, top = [], TOP
    for i, raw in enumerate(data.get("lanes", [])):
        lane = checked(raw, f"lane #{i + 1}", LANE_KEYS, ("id", "name"))
        height = lane.get("rows", 1) * ROW
        lanes.append((lane["id"], lane["name"][lang], top, height))
        top += height
    if len({lane_id for lane_id, *_ in lanes}) != len(lanes):
        raise bad("a lane is listed twice — an id is used once per diagram")
    lane_box = {lane_id: (y, h) for lane_id, _, y, h in lanes}
    nodes: dict[str, Node] = {}
    for i, raw in enumerate(data.get("nodes", [])):
        raw = checked(raw, f"node #{i + 1}", NODE_KEYS, ("id", "kind", "lane", "col"))
        node = Node(
            id=str(raw["id"]),
            kind=str(raw["kind"]),
            label=raw["label"][lang] if "label" in raw else "",
            lane=str(raw["lane"]),
            col=int(raw["col"]),
            row=int(raw.get("row", 0)),
            span=int(raw.get("span", 1)),
            of=str(raw.get("for", "")),
            attrs={key: str(raw[key]) for key in ATTRS if key in raw},
            longest=max(map(len, raw.get("label", {}).values()), default=0),
        )
        if node.id in nodes:
            raise bad(f"node {node.id} is listed twice — an id is used once per diagram")
        if node.kind not in KINDS:
            raise bad(f"node {node.id}: kind {node.kind!r} — use one of {list(KINDS)}")
        if node.lane not in lane_box or not 0 <= node.row < lane_box[node.lane][1] // ROW:
            raise bad(f"node {node.id}: no row {node.row} in lane {node.lane!r} — fix lane/row")
        if (node.kind in NOTES) != bool(node.of):
            raise bad(
                f"node {node.id}: `for` is for an annotation or a datastore, and required there "
                "— add or remove it"
            )
        nodes[node.id] = node
    notes = sum(n.kind == "annotation" for n in nodes.values())
    if notes > MAX_ANNOTATIONS:
        raise bad(
            f"{notes} annotations — at most {MAX_ANNOTATIONS} per diagram, drop or merge some"
        )
    cells: dict[tuple[str, int, int], str] = {}
    for node in nodes.values():
        for col in range(node.col, node.col + node.span):
            if other := cells.setdefault((node.lane, node.row, col), node.id):
                if other != node.id:
                    raise bad(f"nodes {other} and {node.id} share a cell — move one")
    flows = []
    for i, raw in enumerate(data.get("flows", [])):
        raw = checked(raw, f"flow #{i + 1}", FLOW_KEYS, ("from", "to"))
        src, dst = str(raw["from"]), str(raw["to"])
        for end in (src, dst):
            if end not in nodes or nodes[end].kind in NOTES:
                raise bad(
                    f"flow {src} -> {dst}: {end!r} is not a flow node of this diagram — fix from/to"
                )
        bend = str(raw.get("bend", "vh" if nodes[src].kind == "gateway" else "hv"))
        if bend not in BENDS:
            raise bad(f"flow {src} -> {dst}: bend {bend!r} — use one of {list(BENDS)}")
        flow_id = str(raw.get("id", f"flow.{src}.to.{dst}"))
        label = raw["label"][lang] if "label" in raw else ""
        flows.append(Flow(flow_id, src, dst, label, bend))
    if len({f.id for f in flows} | set(nodes)) != len(flows) + len(nodes):
        raise bad("two flows, or a flow and a node, have the same id — an id is used once")
    for node in nodes.values():
        if node.of and node.of not in nodes:
            raise bad(
                f"node {node.id}: for = {node.of!r} is not a node of this diagram — fix the id"
            )

    columns = max((n.col + n.span for n in nodes.values()), default=1)
    wide = {
        n.col
        for n in nodes.values()
        if n.kind == "task"
        or (n.kind == "annotation" and n.span == 1)
        or (n.kind != "annotation" and n.longest > LONG_LABEL)
    }
    widths = [WIDE if col in wide else NARROW for col in range(columns)]
    lefts = [LEFT + sum(widths[:col]) for col in range(columns)]
    for node in nodes.values():
        room = sum(widths[node.col : node.col + node.span])
        node.x = lefts[node.col] + room // 2
        node.y = lane_box[node.lane][0] + node.row * ROW + ROW // 2
        if node.kind == "annotation":
            node.text = Label(0, 0, room - 30, _wrap(node.label, room - 30), "start")
            node.w, node.h = room - 16, 14 * len(node.text.lines) + 10
            node.text.x, node.text.y = node.x - node.w // 2 + 8, node.y - node.h // 2 + 5
        else:
            node.w, node.h = SIZE.get(node.kind, (36, 36))
    for flow in flows:
        flow.points = _route(flow, nodes[flow.src], nodes[flow.dst])
        if flow.label:
            flow.text = _flow_label(flow)
            if flow.text is None:
                raise bad(
                    f"flow {flow.id}: the label {flow.label!r} does not fit before the arrow — "
                    "move the target one column further or shorten the label"
                )

    def touched(node: Node, dy: int) -> bool:
        """A flow starts or ends on the top (-1) or the bottom (1) of the node."""
        return any(
            node.edge(0, dy) == point
            for f in flows
            for node_id, point in ((f.src, f.points[0]), (f.dst, f.points[-1]))
            if node_id == node.id
        )

    for node in nodes.values():
        has_in = any(f.dst == node.id for f in flows)
        has_out = any(f.src == node.id for f in flows)
        if node.kind == "task":
            node.tag = "task"  # no user/service icon: it would sit on the text
            node.text = Label(node.x - 69, 0, 138, _wrap(node.label, 138, 6.3))
            node.text.y = node.y - node.text.h // 2
        elif node.kind == "gateway":
            node.tag = "exclusiveGateway"
            width = widths[node.col] - 8
            lines = _wrap(node.label, width)
            y = node.y - 31 - 13 * len(lines)
            # A flow on the top of the diamond: the question moves to the left of that flow.
            node.text = (
                Label(node.x - 10 - width, y, width, lines, "end")
                if touched(node, -1)
                else Label(node.x - width // 2, y, width, lines)
            )
        elif node.kind in EVENTS:
            both = {"start": (False, True), "end": (True, False)}.get(node.kind, (has_in, has_out))
            node.tag = {
                (False, True): "startEvent",
                (True, False): "endEvent",
            }.get(both, "intermediateThrowEvent")
            width = widths[node.col] - 8
            # A flow on the bottom of the circle: the label moves to the right of that flow and
            # has the rest of the column only.
            beside = widths[node.col] // 2 - 14
            node.text = (
                Label(node.x + 10, node.y + 22, beside, _wrap(node.label, beside), "start")
                if touched(node, 1)
                else Label(node.x - width // 2, node.y + 22, width, _wrap(node.label, width))
            )
        elif node.kind == "datastore":
            node.tag = "dataStoreReference"
            width = widths[node.col] - 8
            node.text = Label(node.x + 31, node.y - 7, width, _wrap(node.label, width), "start")
    for node in nodes.values():
        lane_top, lane_height = lane_box[node.lane]
        text = node.text
        if text and not lane_top + 2 <= text.y <= lane_top + lane_height - text.h - 2:
            raise bad(
                f"node {node.id}: its label runs over the edge of the lane — shorten the label, "
                "or move the node away from the lane's first or last row"
            )
    width, height = LEFT + sum(widths) + 60, top + 15
    if width > MAX_WIDTH or height > MAX_HEIGHT:
        raise bad(
            f"the picture is {width}x{height} px, over {MAX_WIDTH}x{MAX_HEIGHT} (one screen) — "
            "use fewer columns or lane rows, or move a part to a stage diagram"
        )
    return Diagram(
        name=path.name.removesuffix(SUFFIX),
        title=data["title"][lang] if "title" in data else "",
        lanes=lanes,
        nodes=nodes,
        flows=flows,
        width=width,
        height=height,
    )


def _link(node: Node, target: Node) -> list[Point]:
    """The dotted line of an annotation or a data store: straight, between the facing sides."""
    if node.col <= target.col < node.col + node.span:
        dy = _sign(node.y - target.y)
        return [target.edge(0, dy), (target.x, node.edge(0, -dy)[1])]
    dx = _sign(node.x - target.x)
    return [target.edge(dx, 0), node.edge(-dx, 0)]


def _bounds(x: int, y: int, w: int, h: int) -> str:
    return f'<dc:Bounds x="{x}" y="{y}" width="{w}" height="{h}"/>'


def _label_bounds(label: Label) -> str:
    """A viewer centres the text in the box, so a label that is not centred gets a tight one."""
    tight = min(label.w, int(5.7 * max(len(line) for line in label.lines)) + 6)
    x = {"start": label.x, "middle": label.x, "end": label.x + label.w - tight}[label.anchor]
    return _bounds(x, label.y, label.w if label.anchor == "middle" else tight, label.h)


def _box(node: Node) -> str:
    return _bounds(node.x - node.w // 2, node.y - node.h // 2, node.w, node.h)


def _waypoints(points: list[Point]) -> str:
    return "".join(f'<di:waypoint x="{x}" y="{y}"/>' for x, y in points)


def bpmn(d: Diagram) -> str:
    notes = [n for n in d.nodes.values() if n.kind in NOTES]
    steps = [n for n in d.nodes.values() if n.kind not in NOTES]
    out = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        "<!-- Generated by `make processes-build` from "
        f"{d.name}{SUFFIX}: edit that file, never this one. -->",
        '<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"'
        ' xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"'
        ' xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"'
        ' xmlns:di="http://www.omg.org/spec/DD/20100524/DI"'
        ' xmlns:bioc="http://bpmn.io/schema/bpmn/biocolor/1.0"'
        f' xmlns:gg="{NAMESPACE}"'
        f' id="definitions.{d.name}" targetNamespace="{NAMESPACE}">',
        f'  <bpmn:collaboration id="collaboration.{d.name}">',
        f'    <bpmn:participant id="participant.{d.name}" name={quoteattr(d.title)}'
        f' processRef="process.{d.name}"/>',
        "  </bpmn:collaboration>",
        f'  <bpmn:process id="process.{d.name}" isExecutable="false">',
        '    <bpmn:laneSet id="lanes">',
    ]
    for lane_id, name, _, _ in d.lanes:
        out.append(f'      <bpmn:lane id="{lane_id}" name={quoteattr(name)}>')
        out += [
            f"        <bpmn:flowNodeRef>{n.id}</bpmn:flowNodeRef>"
            for n in steps
            if n.lane == lane_id
        ]
        out.append("      </bpmn:lane>")
    out.append("    </bpmn:laneSet>")
    for node in steps:
        attrs = "".join(f" gg:{key}={quoteattr(value)}" for key, value in node.attrs.items())
        out.append(f'    <bpmn:{node.tag} id="{node.id}" name={quoteattr(node.label)}{attrs}>')
        out += [f"      <bpmn:incoming>{f.id}</bpmn:incoming>" for f in d.flows if f.dst == node.id]
        out += [f"      <bpmn:outgoing>{f.id}</bpmn:outgoing>" for f in d.flows if f.src == node.id]
        out.append(f"    </bpmn:{node.tag}>")
    for flow in d.flows:
        name = f" name={quoteattr(flow.label)}" if flow.label else ""
        out.append(
            f'    <bpmn:sequenceFlow id="{flow.id}" sourceRef="{flow.src}"'
            f' targetRef="{flow.dst}"{name}/>'
        )
    for node in notes:
        if node.kind == "annotation":
            out.append(
                f'    <bpmn:textAnnotation id="{node.id}"><bpmn:text>{escape(node.label)}'
                "</bpmn:text></bpmn:textAnnotation>"
            )
        else:
            out.append(f'    <bpmn:{node.tag} id="{node.id}" name={quoteattr(node.label)}/>')
        out.append(
            f'    <bpmn:association id="assoc.{node.id}" sourceRef="{node.of}"'
            f' targetRef="{node.id}"/>'
        )
    out += [
        "  </bpmn:process>",
        f'  <bpmndi:BPMNDiagram id="diagram.{d.name}">',
        f'    <bpmndi:BPMNPlane id="plane.{d.name}" bpmnElement="collaboration.{d.name}">',
        f'      <bpmndi:BPMNShape id="participant.{d.name}_di" bpmnElement="participant.{d.name}"'
        f' isHorizontal="true">{_bounds(20, TOP, d.width - 40, d.height - TOP - 15)}'
        "</bpmndi:BPMNShape>",
    ]
    for lane_id, _, top, height in d.lanes:
        out.append(
            f'      <bpmndi:BPMNShape id="{lane_id}_di" bpmnElement="{lane_id}"'
            f' isHorizontal="true">{_bounds(50, top, d.width - 70, height)}</bpmndi:BPMNShape>'
        )
    for node in d.nodes.values():
        text = node.text
        label = (
            f"<bpmndi:BPMNLabel>{_label_bounds(text)}</bpmndi:BPMNLabel>"
            if text and node.kind not in ("task", "annotation")
            else ""
        )
        marker = ' isMarkerVisible="true"' if node.kind == "gateway" else ""
        color = f' bioc:fill="{BLUE_FILL}" bioc:stroke="{BLUE}"' if node.kind == "status" else ""
        out.append(
            f'      <bpmndi:BPMNShape id="{node.id}_di" bpmnElement="{node.id}"{marker}{color}>'
            f"{_box(node)}{label}</bpmndi:BPMNShape>"
        )
    for flow in d.flows:
        text = flow.text
        label = f"<bpmndi:BPMNLabel>{_label_bounds(text)}</bpmndi:BPMNLabel>" if text else ""
        out.append(
            f'      <bpmndi:BPMNEdge id="{flow.id}_di" bpmnElement="{flow.id}">'
            f"{_waypoints(flow.points)}{label}</bpmndi:BPMNEdge>"
        )
    for node in notes:
        out.append(
            f'      <bpmndi:BPMNEdge id="assoc.{node.id}_di" bpmnElement="assoc.{node.id}">'
            f"{_waypoints(_link(node, d.nodes[node.of]))}</bpmndi:BPMNEdge>"
        )
    out += ["    </bpmndi:BPMNPlane>", "  </bpmndi:BPMNDiagram>", "</bpmn:definitions>"]
    return "\n".join(out) + "\n"


def _text(label: Label, size: int = 11, color: str = INK) -> str:
    x = {"start": label.x, "middle": label.x + label.w // 2, "end": label.x + label.w}
    spans = "".join(
        f'<tspan x="{x[label.anchor]}" y="{label.y + 10 + 13 * i}">{escape(line)}</tspan>'
        for i, line in enumerate(label.lines)
    )
    return f'<text font-size="{size}" fill="{color}" text-anchor="{label.anchor}">{spans}</text>'


def _sideways(x: int, y: int, text: str) -> str:
    return (
        f'<text font-size="12" fill="{INK}" text-anchor="middle"'
        f' transform="translate({x} {y}) rotate(-90)">{escape(text)}</text>'
    )


def _line(points: list[Point], extra: str) -> str:
    path = " ".join(f"{x},{y}" for x, y in points)
    return f'<polyline points="{path}" fill="none" stroke="{INK}" stroke-width="1.5" {extra}/>'


def _shape(n: Node) -> str:
    left, top = n.x - n.w // 2, n.y - n.h // 2
    if n.kind == "task":
        return (
            f'<rect x="{left}" y="{top}" width="{n.w}" height="{n.h}" rx="10" fill="#fff"'
            f' stroke="{INK}" stroke-width="2"/>'
        )
    if n.kind == "gateway":
        return (
            f'<path d="M{n.x},{top} L{left + n.w},{n.y} L{n.x},{top + n.h} L{left},{n.y} Z"'
            f' fill="#fff" stroke="{INK}" stroke-width="2"/>'
            f'<path d="M{n.x - 7},{n.y - 7} L{n.x + 7},{n.y + 7} M{n.x + 7},{n.y - 7}'
            f' L{n.x - 7},{n.y + 7}" stroke="{INK}" stroke-width="3"/>'
        )
    if n.kind == "annotation":
        return (
            f'<path d="M{left + 10},{top} H{left} V{top + n.h} H{left + 10}" fill="none"'
            f' stroke="{INK}" stroke-width="1.5"/>'
        )
    if n.kind == "datastore":
        return (
            f'<path d="M{left},{top + 8} V{top + n.h - 8} A25,8 0 0 0 {left + n.w},{top + n.h - 8}'
            f' V{top + 8} A25,8 0 0 0 {left},{top + 8} A25,8 0 0 0 {left + n.w},{top + 8}"'
            f' fill="#fff" stroke="{INK}" stroke-width="2"/>'
        )
    fill, stroke = (BLUE_FILL, BLUE) if n.kind == "status" else ("#fff", INK)
    ring = f'cx="{n.x}" cy="{n.y}" fill="{fill}" stroke="{stroke}"'
    if n.tag == "endEvent":
        return f'<circle {ring} r="17" stroke-width="4"/>'
    inner = (
        f'<circle {ring} r="14" stroke-width="1.5"/>' if n.tag == "intermediateThrowEvent" else ""
    )
    return f'<circle {ring} r="18" stroke-width="1.5"/>{inner}'


def svg(d: Diagram) -> str:
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{d.width}" height="{d.height}"'
        f' viewBox="0 0 {d.width} {d.height}" font-family="Arial, Helvetica, sans-serif">',
        f"<title>{escape(d.title)}</title>",
        f"<!-- Generated by `make processes-build` from {d.name}{SUFFIX}: edit that file. -->",
        '<defs><marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8"'
        f' markerHeight="8" orient="auto"><path d="M0,1 L10,5 L0,9 Z" fill="{INK}"/></marker>'
        "</defs>",
        f'<rect width="{d.width}" height="{d.height}" fill="#fff"/>',
        f'<rect x="20" y="{TOP}" width="{d.width - 40}" height="{d.height - TOP - 15}"'
        f' fill="#fff" stroke="{INK}" stroke-width="1.5"/>',
        _sideways(39, d.height // 2, d.title),
    ]
    for _, name, top, height in d.lanes:
        out.append(
            f'<rect x="50" y="{top}" width="{d.width - 70}" height="{height}" fill="none"'
            f' stroke="{INK}" stroke-width="1.5"/>'
        )
        out.append(_sideways(69, top + height // 2, name))
    for flow in d.flows:
        out.append(_line(flow.points, 'stroke-linejoin="round" marker-end="url(#arrow)"'))
    for node in d.nodes.values():
        if node.of:
            out.append(_line(_link(node, d.nodes[node.of]), 'stroke-dasharray="2 4"'))
    for node in d.nodes.values():
        out.append(_shape(node))
        if node.text:
            size, color = (12, INK) if node.kind == "task" else (11, INK)
            out.append(_text(node.text, size, BLUE if node.kind == "status" else color))
    out += [_text(flow.text) for flow in d.flows if flow.text]
    out.append("</svg>")
    return "\n".join(out) + "\n"


def outputs(source: Path) -> dict[Path, str]:
    """What `source` (a .diagram.toml) builds: a .bpmn and an .svg per language, by path."""
    built = {}
    for lang in LANGS:
        diagram = load(source, lang)
        built[source.parent / lang / f"{diagram.name}.bpmn"] = bpmn(diagram)
        built[source.parent / lang / f"{diagram.name}.svg"] = svg(diagram)
    return built


def main() -> int:
    for source in sorted(DOCS.glob(f"*/{FOLDER}/*{SUFFIX}")):
        for path, content in outputs(source).items():
            path.parent.mkdir(exist_ok=True)
            path.write_text(content, encoding="utf-8")
            print(path.relative_to(DOCS.parent.parent))
    return 0


if __name__ == "__main__":
    sys.exit(main())
