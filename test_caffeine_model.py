"""가상 입력값으로 계산식 검증: python -m unittest -v"""
import unittest
from datetime import datetime, timedelta
from caffeine_model import (
    daily_limit, total_mg, target_amount, remaining_mg,
    crossing_time, concentration_mg_l, TARGET_MG_L,
)


class ModelTests(unittest.TestCase):
    def setUp(self):
        self.t = datetime(2026, 12, 28, 18)
        self.r = [{"quantity": 2, "mg": 80, "when": self.t}]

    def test_daily(self):
        self.assertEqual(daily_limit(60), 150)
        self.assertEqual(total_mg(self.r), 160)

    def test_half_life(self):
        self.assertAlmostEqual(remaining_mg(self.r, self.t + timedelta(hours=5)), 80)
        self.assertAlmostEqual(remaining_mg(self.r, self.t + timedelta(hours=10)), 40)

    def test_target(self):
        self.assertAlmostEqual(target_amount(60), 51.033132)
        self.assertAlmostEqual(concentration_mg_l(target_amount(60), 60), TARGET_MG_L)

    def test_multiple_times(self):
        records = self.r + [{"quantity": 1, "mg": 80, "when": self.t + timedelta(hours=5)}]
        self.assertAlmostEqual(remaining_mg(records, self.t + timedelta(hours=5)), 160)
        self.assertEqual(remaining_mg(records, self.t - timedelta(minutes=1)), 0)

    def test_crossing_midnight(self):
        when = crossing_time(self.r, 60)
        self.assertGreater(when.date(), self.t.date())
        self.assertLessEqual(remaining_mg(self.r, when), target_amount(60))
        self.assertGreater(remaining_mg(self.r, when - timedelta(minutes=1)), target_amount(60))

    def test_already_below(self):
        records = [{"quantity": 1, "mg": 10, "when": self.t}]
        self.assertEqual(crossing_time(records, 60), self.t)


if __name__ == "__main__":
    unittest.main()
