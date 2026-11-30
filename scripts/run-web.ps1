param([ValidateSet('build', 'check', 'test', 'serve')][string]$Action = 'build')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$rheaNode = Get-Command node -ErrorAction SilentlyContinue
if ($rheaNode) { $rheaNode = $rheaNode.Source }
elseif (Test-Path -LiteralPath '.tools/node.exe') { $rheaNode = (Resolve-Path -LiteralPath '.tools/node.exe').Path }
else { throw 'Node.js 22+ is required. Install Node.js LTS, then run npm ci.' }
switch ($Action) {
  'build' { & $rheaNode scripts/build.mjs }
  'check' {
    & $rheaNode scripts/generate-protocol.mjs --check
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & $rheaNode scripts/check-web.mjs
  }
  'test' { & $rheaNode --test (Get-ChildItem -LiteralPath tests -Filter '*.test.mjs' | ForEach-Object FullName) }
  'serve' { & $rheaNode scripts/serve.mjs }
}
exit $LASTEXITCODE
