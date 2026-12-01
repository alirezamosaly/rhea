// Read-only project audit using the existing Firebase CLI account. Never logs tokens.
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const auth = require('firebase-tools/lib/auth');
const { requireAuth } = require('firebase-tools/lib/requireAuth');
const { Client } = require('firebase-tools/lib/apiv2');
const project = JSON.parse(await readFile('.firebaserc', 'utf8')).projects.default;
if (project !== 'rhea-119bb') throw new Error('Unexpected project; audit stopped.');
const account = auth.getProjectDefaultAccount(process.cwd());
if (!account) throw new Error('Run firebase login with your own account first.');
const options = { project, nonInteractive: true };
auth.setActiveAccount(options, account);
await requireAuth(options);
const report = { checkedAt: new Date().toISOString(), project, account: account.user.email };
const directory = new URL('../.cache/firebase-audit/', import.meta.url);
await mkdir(directory, { recursive: true });
async function query(origin, version, path, extra = {}) {
  try {
    const response = await new Client({ urlPrefix: origin, apiVersion: version }).request({ method: 'GET', path, ...extra });
    return response.body;
  } catch (error) {
    return { auditError: true, status: error.status || error.context?.response?.statusCode || null, message: error.message };
  }
}
const permissions = [
  'firebase.projects.get','firebasehosting.sites.get','firebasehosting.sites.update',
  'firebaserules.releases.get','firebaserules.rulesets.get','firebaserules.releases.update','firebaserules.rulesets.create',
  'datastore.databases.get','datastore.entities.get','datastore.entities.create','datastore.entities.update',
  'firebaseauth.configs.get','firebaseauth.configs.update','firebaseappcheck.services.get','firebaseappcheck.services.update',
  'serviceusage.services.list','serviceusage.services.enable','resourcemanager.projects.getIamPolicy',
];
report.permissions = await query('https://cloudresourcemanager.googleapis.com', 'v1', `/projects/${project}:testIamPermissions`, { method: 'POST', body: { permissions } });
report.project = project;
report.projectMetadata = await query('https://firebase.googleapis.com', 'v1beta1', `/projects/${project}`);
const number = report.projectMetadata.projectNumber;
report.hostingSites = await query('https://firebasehosting.googleapis.com', 'v1beta1', `/projects/${project}/sites`);
report.domains = await query('https://firebasehosting.googleapis.com', 'v1beta1', `/projects/${project}/sites/rhea-119bb/customDomains`);
const live = await query('https://firebasehosting.googleapis.com', 'v1beta1', '/sites/rhea-119bb/releases', { queryParams: { pageSize: 1 } });
report.liveRelease = live.auditError ? live : { releases: live.releases?.map(release => ({
  name: release.name, type: release.type, releaseTime: release.releaseTime,
  version: release.version && { name: release.version.name, config: release.version.config, fileCount: release.version.fileCount, versionBytes: release.version.versionBytes },
})) };
report.databases = await query('https://firestore.googleapis.com', 'v1', `/projects/${project}/databases`);
const identity = await query('https://identitytoolkit.googleapis.com', 'admin/v2', `/projects/${project}/config`);
report.authentication = identity.auditError ? identity : { anonymousEnabled: identity.signIn?.anonymous?.enabled === true, authorizedDomains: identity.authorizedDomains, emailPasswordEnabled: identity.signIn?.email?.enabled === true };
report.appCheck = number ? await query('https://firebaseappcheck.googleapis.com', 'v1', `/projects/${number}/services`) : { auditError: true, message: 'Project number unavailable' };
report.billing = await query('https://cloudbilling.googleapis.com', 'v1', `/projects/${project}/billingInfo`);
const release = await query('https://firebaserules.googleapis.com', 'v1', `/projects/${project}/releases/cloud.firestore`);
report.rulesRelease = release;
if (release.rulesetName) {
  const rules = await query('https://firebaserules.googleapis.com', 'v1', `/${release.rulesetName}`);
  report.rulesFiles = rules.auditError ? rules : rules.source?.files?.map(file => ({ name: file.name, bytes: Buffer.byteLength(file.content) }));
  if (!rules.auditError) await writeFile(new URL('production-ruleset.json', directory), JSON.stringify(rules.source, null, 2));
}
// Read just the aggregate, never users or individual interest entries.
const aggregate = await query('https://firestore.googleapis.com', 'v1', `/projects/${project}/databases/(default)/documents/rheaInterestStats/public`);
report.aggregate = aggregate.auditError ? aggregate : { exists: true, fields: aggregate.fields };
if (number) {
  const services = await query('https://serviceusage.googleapis.com', 'v1', `/projects/${number}/services`, { queryParams: { filter: 'state:ENABLED', pageSize: 200 } });
  report.enabledServices = services.auditError ? services : services.services?.map(service => service.config?.name);
}
await writeFile(new URL('report.json', directory), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
