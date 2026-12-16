param(
  [string]$OutputDir = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$iscc = & (Join-Path $PSScriptRoot "install-inno-setup.ps1") | Select-Object -Last 1
$epoch = & (Join-Path $PSScriptRoot "source-date.ps1")
$date = [DateTimeOffset]::FromUnixTimeSeconds($epoch).UtcDateTime.ToString("yyyy-MM-dd")
$arguments = @("/Q", "/DSourceDate=$date")
if ($OutputDir) { $arguments += "/O$OutputDir" }
$arguments += (Join-Path $root "installer\shareguard.iss")
& $iscc @arguments
if ($LASTEXITCODE -ne 0) { throw "ISCC exited $LASTEXITCODE" }
