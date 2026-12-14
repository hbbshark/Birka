# Use the installed Node 24 LTS even if a newer Node is first in PATH.
$node24 = Get-Command node.exe -All | Where-Object { $_.Version.Major -eq 24 } | Select-Object -First 1
if (-not $node24) {
  $runtime = Join-Path $HOME '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe'
  if (Test-Path -LiteralPath $runtime) { $node24 = Get-Command $runtime }
}
if (-not $node24 -or $node24.Version.Major -ne 24) { throw 'Install Node.js 24 LTS to run Birka locally.' }
Push-Location (Join-Path $PSScriptRoot '..')
try {
  & $node24.Source node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3000
} finally {
  Pop-Location
}
