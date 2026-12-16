$ErrorActionPreference = "Stop"
if ($env:SOURCE_DATE_EPOCH) {
  Write-Output ([long]$env:SOURCE_DATE_EPOCH)
  exit 0
}
$root = Split-Path -Parent $PSScriptRoot
$epoch = git -C $root log -1 --format=%ct 2>$null
if ($LASTEXITCODE -ne 0 -or -not $epoch) {
  throw "Set SOURCE_DATE_EPOCH or run from a Git checkout."
}
Write-Output ([long]$epoch)
