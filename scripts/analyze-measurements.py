"""Describe independent validation frames; never infer physical accuracy from simulation."""
import csv
import json
import math
import statistics
import sys
from collections import defaultdict


def analyze(rows):
    frames = defaultdict(list)
    for row in rows:
        if row.get('frameMs', '') == '':
            continue
        frames[(row.get('deviceId'), row.get('session'), row['frameMs'])].append(row)
    errors = []
    unknown_pose = 0
    noise = defaultdict(list)
    eligible = 0
    complete = 0
    for samples in frames.values():
        if len(samples) != 12 or {row.get('channel') for row in samples} != {str(i) for i in range(12)}:
            continue
        complete += 1
        if any(row.get('experiment') != 'validation' or row.get('quality') != 'ESTIMATED' or
               row.get('volumeStale') != 'false' or row.get('systemState') != 'MEASURING' for row in samples):
            continue
        if any(row.get('pose') != 'Aufrecht' and row.get('uprightConfirmed') != 'true' for row in samples):
            unknown_pose += 1
            continue
        try:
            known = {float(row['knownVolumeMl']) for row in samples}
            estimates = [float(row['estimatedVolumeMl']) for row in samples]
            if len(known) != 1 or any(not math.isfinite(x) or x < 0 or x > 1000 for x in [*known, *estimates]):
                continue
            actual = next(iter(known))
            errors.append(statistics.mean(estimates)-actual)
            eligible += 1
            for row in samples:
                noise[(row['deviceId'], row['session'], actual, row['channel'])].append(float(row['delta']))
        except (ValueError, KeyError):
            continue
    return {
        'frameGroups': len(frames), 'completeFrameGroups': complete, 'eligibleValidationFrames': eligible,
        'excludedUnknownPoseFrames': unknown_pose,
        'meanAbsoluteErrorMl': statistics.mean(abs(x) for x in errors) if errors else None,
        'maxAbsoluteErrorMl': max((abs(x) for x in errors), default=None),
        'channelDeltaStdDev': [
            {'deviceId': key[0], 'session': key[1], 'knownVolumeMl': key[2], 'channel': int(key[3]),
             'samples': len(values), 'standardDeviation': statistics.stdev(values)}
            for key, values in noise.items() if len(values) > 1
        ],
        'limits': 'Descriptive values only. Estimates are the last BLE-reported values; use stable plateaus. Calibration and simulation are not independent physical validation.'
    }


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python scripts/analyze-measurements.py path/to/validation.csv')
    with open(sys.argv[1], encoding='utf-8-sig', newline='') as source:
        print(json.dumps(analyze(list(csv.DictReader(source))), ensure_ascii=False, indent=2))
