param([ValidateSet('start', 'test')][string]$Action = 'test')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
. "$PSScriptRoot/resolve-node.ps1"
$rheaNode = Resolve-RheaNode
$env:PATH = (Split-Path -Parent $rheaNode) + ';' + $env:PATH
if (Test-Path -LiteralPath '.tools/java21') {
  $rheaJavaDirectory = Get-ChildItem -LiteralPath '.tools/java21' -Directory | Select-Object -First 1
  if ($rheaJavaDirectory) {
    $env:JAVA_HOME = $rheaJavaDirectory.FullName
    $env:PATH = $env:JAVA_HOME + '\bin;' + $env:PATH
  }
}
$env:FIREBASE_EMULATORS_PATH = Join-Path (Get-Location) '.cache/firebase-emulators'
if (!(Test-Path -LiteralPath 'node_modules/firebase-tools/lib/bin/firebase.js')) { throw 'Run npm ci first.' }
& $rheaNode scripts/build.mjs --emulators
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$rheaResult = 1
try {
  if ($Action -eq 'test') {
    & $rheaNode node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --only auth,firestore,hosting --project demo-rhea-interest --config firebase.emulators.json 'node scripts/test-firebase.mjs'
  } else {
    & $rheaNode node_modules/firebase-tools/lib/bin/firebase.js emulators:start --only auth,firestore,hosting --project demo-rhea-interest --config firebase.emulators.json
  }
  $rheaResult = $LASTEXITCODE
} finally {
  & $rheaNode scripts/build.mjs
  if ($LASTEXITCODE -ne 0) { $rheaResult = $LASTEXITCODE }
}
exit $rheaResult
