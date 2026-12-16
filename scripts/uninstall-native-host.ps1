$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "browser-hosts.ps1")
foreach ($path in $NativeHostKeys.Values) {
  Remove-Item $path -Recurse -Force -ErrorAction SilentlyContinue
}
$dir = Join-Path $env:LOCALAPPDATA "ShareGuard"
Remove-Item (Join-Path $dir "$HostName.json") -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $dir "$HostName.chromium.json") -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $dir "$HostName.firefox.json") -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $dir "shareguard-native.exe") -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $dir "Extension") -Recurse -Force -ErrorAction SilentlyContinue
Write-Output "Removed the ShareGuard native messaging host from every supported browser."
