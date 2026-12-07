"""The diagram generator (`build_diagrams.py`): what a `.diagram.toml` builds, and that every
mistake in one is refused with a message naming the file and the element.

No database, no stack, standard library only: python3 -m unittest discover scripts/processes
"""

import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from build_diagrams import LANGS, MAX_ANNOTATIONS, load, outputs

VALID = """title = { pl = "Trening", en = "Workout" }
lanes = [{ id = "lane.pwa", name = { pl = "Użytkownik (PWA)", en = "User (PWA)" }, rows = 2 }]

[[nodes]]
id = "start.a"
kind = "start"
label = { pl = "Start", en = "Start" }
lane = "lane.pwa"
col = 0

[[nodes]]
id = "gw.ok"
kind = "gateway"
label = { pl = "W porządku?", en = "All right?" }
lane = "lane.pwa"
col = 1

[[nodes]]
id = "end.a"
kind = "end"
label = { pl = "Koniec", en = "End" }
lane = "lane.pwa"
col = 2

[[nodes]]
id = "end.b"
kind = "end"
label = { pl = "Odmowa", en = "Refusal" }
lane = "lane.pwa"
col = 1
row = 1

[[flows]]
from = "start.a"
to = "gw.ok"

[[flows]]
id = "flow.ok.yes"
from = "gw.ok"
to = "end.a"
label = { pl = "tak", en = "yes" }

[[flows]]
id = "flow.ok.no"
from = "gw.ok"
to = "end.b"
label = { pl = "nie", en = "no" }
"""
NOTE = """
[[nodes]]
id = "note.{n}"
kind = "annotation"
for = "end.a"
label = {{ pl = "Uwaga", en = "Note" }}
lane = "lane.pwa"
col = {col}
row = 1
"""


MISTAKES = [
    ("col = 1\nrow = 1", "col = 2", "end.a and end.b share a cell"),
    ('pl = "tak"', 'pl = "tak, ale dopiero po zatwierdzeniu"', "flow.ok.yes"),
    ('pl = "W porządku?"', 'pl = "' + "Bardzo długie pytanie? " * 4 + '"', "edge of the lane"),
    ("[[flows]]", "[[flow]]", "unknown keys ['flow']"),
    ('kind = "start"', 'kind = "start"\ncolour = "red"', "node 'start.a': unknown keys"),
    ('id = "start.a"\n', "", "node #1: no ['id']"),
    ('lane = "lane.pwa"\ncol = 0', "col = 0", "node 'start.a': no ['lane']"),
    ('from = "start.a"\n', "", "flow #1: no ['from']"),
    ('lanes = [{ id = "lane.pwa", ', "lanes = [{ ", "lane #1: no ['id']"),
    ("col = 0", 'col = "0"', "col = '0' is not int"),
    ('to = "gw.ok"', 'to = "gw.gone"', "'gw.gone' is not a flow node"),
    ('id = "end.a"', 'id = "end.<a>"', "an id is made of"),
    ('id = "flow.ok.no"', 'id = "flow.ok.NO"', "an id is made of"),
    ('label = { pl = "Koniec", en = "End" }', 'label = "Koniec"', "label = 'Koniec' is not dict"),
    ('pl = "Koniec", en = "End"', 'pl = "Koniec"', "label needs a text in every language"),
    ('pl = "Koniec", en = "End"', 'pl = "Koniec", en = " "', "label needs a text in every"),
    ('title = { pl = "Trening", en = "Workout" }', 'title = { pl = "x" }', "title needs"),
    ('name = { pl = "Użytkownik (PWA)", en = "User (PWA)" }', 'name = { en = "x" }', "name needs a text"),
    ('kind = "gateway"', 'kind = "hub"', "kind 'hub'"),
    ("title = {", "title = {{", "is not valid TOML"),
    ("col = 2", "col = 30", "one screen"),
    ("rows = 2", "rows = 7", "one screen"),
]


class BuildDiagramsTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def source(self, text: str, sub: str = "") -> Path:
        path = self.tmp / sub / "diagrams" / "sample.diagram.toml"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def refused(self, old: str, new: str) -> str:
        """The message the generator refuses VALID with after replacing the first `old`."""
        self.assertIn(old, VALID, f"VALID no longer contains {old!r}")
        with self.assertRaisesRegex(ValueError, r"sample\.diagram\.toml") as caught:
            outputs(self.source(VALID.replace(old, new, 1)))
        self.assertIn(" — ", str(caught.exception))  # it says what to do
        return str(caught.exception)

    def test_one_source_builds_every_language_with_the_same_ids(self) -> None:
        built = outputs(self.source(VALID))
        base = self.tmp / "diagrams"
        self.assertEqual(
            {p.relative_to(base).as_posix() for p in built},
            {f"{lang}/sample.{kind}" for lang in LANGS for kind in ("bpmn", "svg")},
        )
        ids = {
            lang: sorted(e.get("id") for e in ET.fromstring(built[base / lang / "sample.bpmn"]).iter() if e.get("id"))
            for lang in LANGS
        }
        self.assertEqual(ids["pl"], ids["en"])
        self.assertIn("flow.ok.yes", ids["pl"])
        self.assertIn('name="tak"', built[base / "pl" / "sample.bpmn"])
        self.assertIn('name="yes"', built[base / "en" / "sample.bpmn"])

    def test_the_build_is_deterministic(self) -> None:
        source = self.source(VALID)
        self.assertEqual(outputs(source), outputs(source))

    def test_a_long_label_in_one_language_widens_the_column_in_both(self) -> None:
        source = self.source(VALID.replace('en = "End"', 'en = "The workout is finished and the stats were rebuilt"'))
        short = self.source(VALID, "short")
        self.assertEqual(load(source, "pl").width, load(source, "en").width)
        self.assertGreater(load(source, "pl").width, load(short, "pl").width)

    def test_a_mistake_is_refused_by_name(self) -> None:
        for old, new, said in MISTAKES:
            with self.subTest(said=said):
                self.assertIn(said, self.refused(old, new))

    def test_a_node_that_is_not_a_table_is_refused(self) -> None:
        with self.assertRaisesRegex(ValueError, r"sample\.diagram\.toml \(pl\): node #1 is not a table"):
            outputs(self.source("nodes = [7]\n"))

    def test_lanes_of_the_wrong_type_are_refused(self) -> None:
        for value in ('"x"', "3", "{ a = 1 }"):
            with self.subTest(value=value):
                self.assertIn("lanes", self.refused(VALID.splitlines()[1], f"lanes = {value}"))

    def test_more_annotations_than_allowed_are_refused(self) -> None:
        notes = "".join(NOTE.format(n=n, col=n + 2) for n in range(MAX_ANNOTATIONS + 1))
        self.assertIn("annotations — at most", self.refused("\n[[flows]]", notes + "\n[[flows]]"))

    def test_the_allowed_number_of_annotations_builds(self) -> None:
        notes = "".join(NOTE.format(n=n, col=n + 2) for n in range(MAX_ANNOTATIONS))
        self.assertTrue(outputs(self.source(VALID + notes)))


if __name__ == "__main__":
    unittest.main()
