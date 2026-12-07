"""The guard of docs/processes/ (ADR 010): every process's description, diagrams, Postman
collection and the code agree. Seconds, no stack, standard library only:

    python3 -m unittest discover -s scripts/processes      (make processes-check, part of make check)

The rules are numbered as in docs/processes/README.md, "What the guard checks".
"""

import json
import shutil
import tempfile
import unittest
from pathlib import Path

from build_diagrams import outputs
from process_docs import load_processes, problems

REPO = Path(__file__).resolve().parents[2]
DOCS = REPO / "docs" / "processes"

SOURCE = """title = { pl = "Próba", en = "Sample" }
lanes = [
  { id = "lane.pwa", name = { pl = "Użytkownik (PWA)", en = "User (PWA)" } },
  { id = "lane.app", name = { pl = "Użytkownik (aplikacja)", en = "User (app)" } },
  { id = "lane.system", name = { pl = "System (automatycznie)", en = "System (automatic)" } },
]
nodes = [
  { id = "status.draft", kind = "status", label = { pl = "W trakcie", en = "In progress" }, lane = "lane.pwa", col = 0 },
  { id = "workout.complete", kind = "task", label = { pl = "Zakończ trening", en = "Finish the workout" }, lane = "lane.pwa", col = 1, endpoint = "PATCH /api/workouts/{id}", transition = "DRAFT->COMPLETED" },
  { id = "gw.ok", kind = "gateway", label = { pl = "Udało się?", en = "Did it work?" }, lane = "lane.pwa", col = 2 },
  { id = "status.completed", kind = "status", label = { pl = "Zakończony", en = "Finished" }, lane = "lane.pwa", col = 3 },
  { id = "app.complete", kind = "task", label = { pl = "Zakończ trening", en = "Finish the workout" }, lane = "lane.app", col = 1, endpoint = "POST /api/sync/push", op = "workout.complete" },
  { id = "stats.rebuild", kind = "task", label = { pl = "Przelicz statystyki", en = "Rebuild the stats" }, lane = "lane.system", col = 3, job = "JOB" },
]
flows = [
  { from = "status.draft", to = "workout.complete" },
  { from = "workout.complete", to = "gw.ok" },
  { id = "flow.ok.yes", from = "gw.ok", to = "status.completed", label = { pl = "tak", en = "yes" } },
  { from = "status.completed", to = "stats.rebuild" },
]
"""
REQUESTS = ["[workout.complete] a", "[app.complete] b", "[gw.ok flow.ok.yes] c", "[stats.rebuild] d"]


class RealProcessesTest(unittest.TestCase):
    def test_every_process_agrees_with_its_diagrams_collection_and_code(self) -> None:
        processes = load_processes(DOCS)
        self.assertTrue(processes, "docs/processes/ has no */process.md")
        found = [line for process in processes for line in problems(process, REPO)]
        self.assertEqual(found, [], "\n" + "\n".join(found))


class GuardTest(unittest.TestCase):
    """The guard on a small process in a copy of the repo's checked files: valid, then broken one
    way at a time."""

    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.repo = Path(self._tmp.name)
        for rel in ("docs/api/openapi.yaml", "backend/src/modules/sync/sync.schema.ts", "backend/prisma/schema.prisma"):
            (self.repo / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(REPO / rel, self.repo / rel)
        (self.repo / "backend/job.ts").write_text("export async function rebuildStats() {}\n")
        self.dir = self.repo / "docs/processes/sample"

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def found(self, source: str = SOURCE, requests: list[str] = REQUESTS, statuses: str = "backend/prisma/schema.prisma:WorkoutStatus") -> str:
        (self.dir / "diagrams").mkdir(parents=True, exist_ok=True)
        (self.dir / "e2e").mkdir(exist_ok=True)
        toml = self.dir / "diagrams/overview.diagram.toml"
        toml.write_text(source.replace("JOB", "backend/job.ts:rebuildStats"), encoding="utf-8")
        for path, content in outputs(toml).items():
            path.parent.mkdir(exist_ok=True)
            path.write_text(content, encoding="utf-8")
        (self.dir / "process.md").write_text(
            f"---\nid: sample\ndiagrams:\n  - overview\ncollection: sample.postman_collection.json\nstatuses: {statuses}\ncode:\n  - backend/job.ts\n---\n"
        )
        collection = {
            "info": {"name": "s", "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"},
            "item": [{"name": n, "request": {}} for n in requests],
        }
        (self.dir / "e2e/sample.postman_collection.json").write_text(json.dumps(collection))
        return "\n".join(problems(load_processes(self.repo / "docs/processes")[0], self.repo))

    def test_a_valid_process_passes(self) -> None:
        self.assertEqual(self.found(), "")

    def test_each_mistake_is_reported(self) -> None:
        cases = [
            ("uncited task", {"requests": REQUESTS[1:]}, "workout.complete: no request"),
            ("uncited branch", {"requests": [*REQUESTS[:2], "[gw.ok] c", REQUESTS[3]]}, "flow.ok.yes: no request"),
            ("unknown id", {"requests": [*REQUESTS, "[gone] x"]}, "gone: a request cites it"),
            ("unknown route", {"source": SOURCE.replace("PATCH /api/workouts/{id}", "PATCH /api/nope")}, "is not a route of docs/api/openapi.yaml"),
            ("unknown op", {"source": SOURCE.replace('op = "workout.complete"', 'op = "workout.fly"')}, "a push needs gg:op"),
            ("pwa pushes", {"source": SOURCE.replace('"PATCH /api/workouts/{id}"', '"POST /api/sync/push", op = "workout.complete"')}, "the PWA never pushes"),
            ("no job", {"source": SOURCE.replace(', job = "JOB"', "")}, "has no gg:job"),
            ("bad job", {"source": SOURCE.replace('job = "JOB"', 'job = "backend/job.ts:nothing"')}, "is not `<file>:<function>`"),
            ("bad status", {"source": SOURCE.replace("DRAFT->COMPLETED", "DRAFT->DONE")}, "names a status"),
            ("unreached status", {"source": SOURCE.replace(', transition = "DRAFT->COMPLETED"', "")}, "COMPLETED is a status no"),
            ("technical label", {"source": SOURCE.replace('en = "Finished"', 'en = "status_completed"')}, "carries an API path"),
        ]
        for name, kwargs, said in cases:
            with self.subTest(name):
                self.assertIn(said, self.found(**kwargs))

    def test_a_stale_built_file_is_reported(self) -> None:
        self.found()
        (self.dir / "diagrams/en/overview.svg").write_text("<svg/>")
        report = "\n".join(problems(load_processes(self.repo / "docs/processes")[0], self.repo))
        self.assertIn("en/overview.svg: is not what overview.diagram.toml builds", report)


if __name__ == "__main__":
    unittest.main()
