import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "run_page"))
from race_splits import elevation_profile, race_splits


class SplitTests(unittest.TestCase):
    def test_noise_and_nonzero_odometer(self):
        self.assertEqual(elevation_profile([10, 11, 10, 11]), [10] * 4)
        self.assertEqual(elevation_profile([10, 11, 12, 13]), [10, 11, 12, 13])
        rows = race_splits(
            {"time": {"data": [0, 5, 10]}, "distance": {"data": [4, 1004, 1004]}}, 10
        )
        self.assertEqual(len(rows), 1)
        self.assertEqual((rows[0]["time"], rows[0]["end"]), (10, 1000))

    def test_crossing_and_stop(self):
        streams = {
            "time": [0, 10, 30, 40],
            "distance": [0, 900, 1100, 1100],
            "moving": [True, True, False, False],
            "heartrate": [120, 160, None, None],
            "altitude": [10, 20, 16, 16],
        }
        first, tail = race_splits({k: {"data": v} for k, v in streams.items()}, 40)
        self.assertEqual((first["time"], first["heart"]), (20, 140))
        self.assertEqual((first["up"], first["down"]), (10, 2))
        self.assertEqual((tail["end"], tail["time"], tail["moving"]), (1100, 40, 10))
        self.assertEqual((tail["heart"], tail["down"]), (160, 2))

    def test_exact_finish_and_absent_sensors(self):
        rows = race_splits(
            {"time": {"data": [0, 20]}, "distance": {"data": [0, 2000]}}, 20
        )
        self.assertEqual([r["time"] for r in rows], [10, 20])
        for key in ("heart", "up", "down", "moving"):
            self.assertIsNone(rows[0][key])
        self.assertEqual(race_splits({}, 20), [])
