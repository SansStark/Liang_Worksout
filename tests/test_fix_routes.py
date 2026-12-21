import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import polyline

from docs import fix_routes as routes


class RouteReviewTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.static = self.root / "src/static"
        self.static.mkdir(parents=True)
        self.source = self.static / "activities.json"
        self.cuts = self.static / "routeBreaks.json"
        self.cuts.write_text("{}", encoding="utf-8")
        (self.static / "hikeRouteSegments.json").write_text("{}", encoding="utf-8")
        self.activities = json.loads(
            (routes.ROOT / "src/static/activities.json").read_bytes()
        )
        self.source.write_text(json.dumps(self.activities), encoding="utf-8")
        self.output = redirect_stdout(io.StringIO())
        self.output.__enter__()
        self.addCleanup(self.output.__exit__, None, None, None)

    def test_known_routes_reproduce_web_breaks(self):
        original = self.source.read_bytes()
        expected = json.loads(
            (routes.ROOT / "src/static/routeBreaks.json").read_bytes()
        )
        for key in ["9914707985", "5239277295", "10976457833", "13117597779"]:
            row = next(a for a in self.activities if str(a["run_id"]) == key)
            day = row["start_date_local"][:10].replace("-", ".")
            edges = routes.proposed_edges(
                routes.lengths(polyline.decode(row["summary_polyline"]))
            )
            self.assertEqual(edges, {i for i, _ in expected[key]})
            args = [day, "--id", key, "--after", ",".join(str(i + 1) for i in edges)]
            before = self.cuts.read_bytes()
            routes.main(args + ["--preview"], self.root)
            self.assertEqual(before, self.cuts.read_bytes())
            routes.main(args + ["--apply"], self.root)
            result = self.cuts.read_bytes()
            self.assertEqual(json.loads(result)[key], expected[key])
            routes.main(args + ["--apply"], self.root)
            self.assertEqual(result, self.cuts.read_bytes())
        self.assertEqual(original, self.source.read_bytes())
        self.assertEqual(
            len(list((self.root / ".cache/route-review").glob("*.json"))), 4
        )

    def test_reject_invalid_or_ambiguous_edits(self):
        for date in ["2024.2.30", "2000.1.1"]:
            with self.assertRaises(ValueError):
                routes.main([date, "--preview"], self.root)
        for edge in ["0", "333", "-1"]:
            with self.assertRaises(ValueError):
                routes.main(["2023.9.25", "--after", edge, "--apply"], self.root)
        row = next(a for a in self.activities if a["run_id"] == 9914707985)
        self.source.write_text(
            json.dumps([row, dict(row, run_id=123)]), encoding="utf-8"
        )
        with self.assertRaises(ValueError):
            routes.main(["2023/9/25", "--after", "1", "--apply"], self.root)
        self.assertEqual(self.cuts.read_bytes(), b"{}")
        self.cuts.write_text('{"123":[[0,"stale"]]}', encoding="utf-8")
        with self.assertRaises(ValueError):
            routes.main(
                ["2023/9/25", "--id", "123", "--after", "3", "--apply"], self.root
            )

    @patch("docs.fix_routes.webbrowser.open")
    @patch("sys.stdin.isatty", return_value=True)
    def test_date_prompt_and_confirmation(self, tty, browser):
        for answer in ["n", "y"]:
            with patch("builtins.input", side_effect=["2023.9.25", "", answer, "q"]):
                routes.main([], self.root)
            self.assertEqual(bool(json.loads(self.cuts.read_bytes())), answer == "y")
        self.assertEqual(browser.call_count, 2)

    @patch("docs.fix_routes.webbrowser.open")
    @patch("sys.stdin.isatty", return_value=True)
    def test_direct_confirmation_after_selecting_activity(self, tty, browser):
        with patch("builtins.input", side_effect=["2023.12.20 15:38", "y", "q"]):
            routes.main([], self.root)
        cuts = json.loads(self.cuts.read_bytes())
        self.assertEqual(list(cuts), ["10408536622"])
        self.assertEqual([edge[0] for edge in cuts["10408536622"]], [1])
        browser.assert_called_once()

    def test_start_time_formats_and_no_nearest_match(self):
        for args in [
            ["2023.12.20", "11:13"],
            ["2023/12/20 11：13"],
            ["2023-12-20T11:13:26"],
        ]:
            routes.main(args + ["--preview"], self.root)
        charts = list((self.root / ".cache/route-review").glob("*.html"))
        self.assertEqual([p.stem for p in charts], ["2023-12-20-10408316441"])
        for clock in ["11:14", "11:13:25", "24:01"]:
            with self.assertRaises(ValueError):
                routes.main(["2023.12.20", clock, "--after", "2", "--apply"], self.root)
        self.assertEqual(self.cuts.read_bytes(), b"{}")

    def test_same_minute_requires_seconds(self):
        row = next(a for a in self.activities if a["run_id"] == 10408536622)
        rows = [row, dict(row, run_id=123, start_date_local="2023-12-20 15:38:10")]
        with self.assertRaises(ValueError):
            routes.select_activity(rows, "2023-12-20 15:38", None, False)
        with patch("builtins.input", side_effect=["15:38", "15:38:10"]):
            self.assertEqual(
                routes.select_activity(rows, "2023-12-20", None, True)["run_id"], 123
            )

    def test_same_second_uses_list_number(self):
        row = next(a for a in self.activities if a["run_id"] == 10408536622)
        rows = [row, dict(row, run_id=123)]
        with patch("builtins.input", return_value="2"):
            self.assertEqual(
                routes.select_activity(rows, "2023-12-20 15:38:39", None, True)[
                    "run_id"
                ],
                123,
            )

    @patch("docs.fix_routes.webbrowser.open")
    @patch("sys.stdin.isatty", return_value=True)
    def test_continuous_review_preserves_prior_saves(self, tty, browser):
        answers = [
            "2023.9.25",
            "y",
            "2023.2.30",
            "2023.12.20 11:13",
            "n",
            "2023.12.20 15:38",
            "y",
            "2023.9.25",
            "1,3",
            "q",
        ]
        with patch("builtins.input", side_effect=answers) as prompt:
            routes.main([], self.root)
        self.assertEqual(prompt.call_count, len(answers))
        cuts = json.loads(self.cuts.read_bytes())
        self.assertEqual(
            {key: [i for i, _ in edges] for key, edges in cuts.items()},
            {"9914707985": [0, 2], "10408536622": [1]},
        )
        self.assertEqual(
            len(list((self.root / ".cache/route-review").glob("*.json"))), 2
        )

    @patch("docs.fix_routes.webbrowser.open")
    @patch("sys.stdin.isatty", return_value=True)
    def test_explicit_date_still_stops_after_one_activity(self, tty, browser):
        with patch("builtins.input", side_effect=["n"]) as prompt:
            routes.main(["2023.9.25"], self.root)
        prompt.assert_called_once()
