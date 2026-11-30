$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
New-Item -ItemType Directory -Force -Path 'tests/.build' | Out-Null
$compilerSetup = 'C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat'
if (-not (Test-Path -LiteralPath $compilerSetup)) { throw 'MSVC not found; use the portable g++ command documented in README.md.' }
& cmd.exe /d /c 'scripts\test-firmware.cmd'
if ($LASTEXITCODE -ne 0) { throw 'Firmware host compilation failed.' }
& './tests/.build/core.exe'
if ($LASTEXITCODE -ne 0) { throw 'Firmware simulation tests failed.' }
& './tests/.build/runtime.exe'
if ($LASTEXITCODE -ne 0) { throw 'Firmware runtime simulation failed.' }
