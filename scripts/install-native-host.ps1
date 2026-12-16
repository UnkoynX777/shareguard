param(
  [switch]$AllBrowsers
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot "browser-hosts.ps1")
$exe = Join-Path $root "native\build\x64\Release\shareguard-native.exe"
if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") {
  $exe = Join-Path $root "native\build\arm64\Release\shareguard-native.exe"
}
if (-not (Test-Path $exe)) {
  throw "Build the native helper first: scripts\build-native.ps1"
}

$extensionId = "bdkcdhphggeglifemnakdlcfbhcoempk"
$firefoxId = "shareguard@shareguard.local"
$dir = Join-Path $env:LOCALAPPDATA "ShareGuard"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$chromiumManifest = Join-Path $dir "$HostName.chromium.json"
$firefoxManifest = Join-Path $dir "$HostName.firefox.json"
$escapedExe = $exe.Replace("\", "\\")
$utf8 = New-Object System.Text.UTF8Encoding $false

$chromiumJson = @"
{
  "name": "$HostName",
  "description": "ShareGuard native audio helper",
  "path": "$escapedExe",
  "type": "stdio",
  "allowed_origins": [
    "chrome-extension://$extensionId/"
  ]
}
"@
$firefoxJson = @"
{
  "name": "$HostName",
  "description": "ShareGuard native audio helper",
  "path": "$escapedExe",
  "type": "stdio",
  "allowed_extensions": [
    "$firefoxId"
  ]
}
"@
[System.IO.File]::WriteAllText($chromiumManifest, $chromiumJson.Trim() + "`n", $utf8)
[System.IO.File]::WriteAllText($firefoxManifest, $firefoxJson.Trim() + "`n", $utf8)
Remove-Item (Join-Path $dir "$HostName.json") -Force -ErrorAction SilentlyContinue

$browsers = @(Get-DetectedBrowsers)
if ($AllBrowsers -or $browsers.Count -eq 0) {
  $browsers = $SupportedBrowsers
  Write-Output "Registering every supported browser"
} else {
  foreach ($browser in $browsers) { Write-Output "$($browser.Name) detected" }
}

$wanted = @($browsers | ForEach-Object { $_.Hosts } | Sort-Object -Unique)
foreach ($key in $wanted) {
  $path = $NativeHostKeys[$key]
  $manifest = if ($key -eq "Mozilla") { $firefoxManifest } else { $chromiumManifest }
  New-Item -Path $path -Force | Out-Null
  Set-Item -Path $path -Value $manifest
  Write-Output "Registered $path"
}
Write-Output "Restart the browsers completely."
Write-Output "Load extension\dist\chromium in a Chromium browser, and extension\dist\firefox in Firefox."
