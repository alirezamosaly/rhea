import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const files = readdirSync('tests/firebase').filter(name => name.endsWith('.test.mjs')).map(name => `tests/firebase/${name}`);
const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], { stdio: 'inherit' });
// Even after a failing test, do not leave an emulator bundle as a deployment candidate.
const build = spawnSync(process.execPath, ['scripts/build.mjs'], { stdio: 'inherit' });
process.exitCode = result.status || build.status || (result.error || build.error ? 1 : 0);
