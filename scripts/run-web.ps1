param([ValidateSet('build', 'check', 'test', 'serve')][string]$Action = 'build')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
. "$PSScriptRoot/resolve-node.ps1"
$rheaNode = Resolve-RheaNode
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
