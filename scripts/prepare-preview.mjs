// Local preparation only. This script never runs Firebase deploy commands.
import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
const build = spawnSync(process.execPath, ['scripts/build.mjs', '--preview'], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status || 1);
const config = JSON.parse(await readFile('firebase.json', 'utf8'));
const sites = Array.isArray(config.hosting) ? config.hosting : [config.hosting];
for (const site of sites) {
  // Keep the existing hosting configuration, targets and hooks; replace only our guard.
  site.predeploy = (site.predeploy || []).map(command => command === 'node scripts/assert-production-build.mjs'
    ? 'node scripts/assert-production-build.mjs --preview' : command);
}
await writeFile('firebase.preview.generated.json', JSON.stringify(config, null, 2) + '\n');
console.log('Preview prepared locally; publishing requires explicit approval.');
