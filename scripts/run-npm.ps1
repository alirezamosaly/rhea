[string[]]$NpmArguments = @($args)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
. "$PSScriptRoot/resolve-node.ps1"
$rheaNode = Resolve-RheaNode
$env:PATH = (Split-Path -Parent $rheaNode) + ';' + $env:PATH
$rheaNpmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
$rheaNpmCli = if ($rheaNpmCommand) { Join-Path (Split-Path -Parent $rheaNpmCommand.Source) 'node_modules/npm/bin/npm-cli.js' }
if (!$rheaNpmCli -or !(Test-Path -LiteralPath $rheaNpmCli)) {
  $rheaNpmCli = Join-Path (Get-Location) '.tools/npm10/package/bin/npm-cli.js'
}
if (!(Test-Path -LiteralPath $rheaNpmCli)) { throw 'npm CLI not found; install npm with a supported Node version.' }
& $rheaNode $rheaNpmCli @NpmArguments
exit $LASTEXITCODE
