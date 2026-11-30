"""Synthetic software fixtures; these values are not hardware measurements."""
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location('analysis', pathlib.Path(__file__).resolve().parents[1] / 'scripts/analyze-measurements.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class AnalysisTest(unittest.TestCase):
    def frame(self, frame=1, **overrides):
        return [dict(deviceId='SIMULATION', session='synthetic unit test', frameMs=str(frame), channel=str(i),
                     experiment='validation', quality='ESTIMATED', volumeStale='false', uprightConfirmed='true',
                     pose='Lage unbekannt', knownVolumeMl='200', estimatedVolumeMl='220', delta='20', systemState='MEASURING', **overrides)
                for i in range(12)]

    def test_one_error_per_complete_frame(self):
        result = module.analyze(self.frame()+self.frame(2))
        self.assertEqual(result['eligibleValidationFrames'], 2)
        self.assertEqual(result['meanAbsoluteErrorMl'], 20)
        self.assertEqual(len(result['channelDeltaStdDev']), 12)

    def test_calibration_stale_incomplete_and_unknown_pose_excluded(self):
        for field, value in [('experiment','calibration'), ('volumeStale','true'), ('uprightConfirmed','false'), ('systemState','CALIBRATING')]:
            rows = self.frame()
            for row in rows:
                row[field] = value
            self.assertIsNone(module.analyze(rows)['meanAbsoluteErrorMl'])
        self.assertEqual(module.analyze(self.frame()[:11])['eligibleValidationFrames'], 0)


if __name__ == '__main__':
    unittest.main()
