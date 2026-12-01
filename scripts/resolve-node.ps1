function Resolve-RheaNode {
  $rheaCandidates = @()
  $rheaInstalledNode = Get-Command node -ErrorAction SilentlyContinue
  if ($rheaInstalledNode) { $rheaCandidates += $rheaInstalledNode.Source }
  $rheaPortableNode = Join-Path (Split-Path -Parent $PSScriptRoot) '.tools/node.exe'
  if (Test-Path -LiteralPath $rheaPortableNode) { $rheaCandidates += $rheaPortableNode }
  foreach ($rheaCandidate in $rheaCandidates) {
    $rheaVersionText = (& $rheaCandidate --version).Trim().TrimStart('v')
    $rheaVersion = [version]$rheaVersionText
    if (($rheaVersion.Major -eq 22 -and $rheaVersion -ge [version]'22.16.0') -or $rheaVersion.Major -eq 24) {
      return $rheaCandidate
    }
  }
  throw 'Firebase tooling requires supported Node.js 22.16+ (22.x) or 24.x. No supported runtime found; no system changes made.'
}
