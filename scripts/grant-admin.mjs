// Uses the operator's short-lived OAuth token, never the web client's credentials.
import { execFileSync } from 'node:child_process';
const uid = process.argv[2];
if (!uid || uid.length > 128) throw new Error('Aufruf: node scripts/grant-admin.mjs VERIFIZIERTE_UID');
const project = 'rhea-119bb';
const token = execFileSync(process.platform === 'win32' ? 'cmd.exe' : 'gcloud',
  process.platform === 'win32' ? ['/d','/c','gcloud auth print-access-token'] : ['auth','print-access-token'],
  {encoding:'utf8'}).trim();
async function accounts(method, payload) {
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/projects/' + project + '/accounts:' + method, {
    method:'POST', headers:{Authorization:'Bearer ' + token, 'Content-Type':'application/json','x-goog-user-project': 'rhea-119bb'},
    body:JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
        'Identity Toolkit: HTTP ' + response.status
        + '\n' + await response.text()
    );
}
  return response.json();
}
const {users} = await accounts('lookup', {localId:[uid]});
const user = users?.[0];
if (user?.localId !== uid || user.email !== 'info@drink-rhea.info' || !user.emailVerified || user.disabled)
  throw new Error('UID gehört nicht zum aktiven, bestätigten Administratorkonto.');
const claims = JSON.parse(user.customAttributes || '{}');
await accounts('update', {localId:uid, customAttributes:JSON.stringify({...claims, admin:true})});
console.log('Admin-Claim gesetzt. Bitte neu anmelden.');
