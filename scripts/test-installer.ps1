param(
  [Parameter(Mandatory = $true)]
  [string]$Setup
)

$ErrorActionPreference = "Stop"
if ($env:CI -ne "true") {
  throw "This test installs and removes ShareGuard for the current Windows user. It runs only in CI."
}
. (Join-Path $PSScriptRoot "browser-hosts.ps1")

$dir = Join-Path $env:LOCALAPPDATA "ShareGuard"
$exe = Join-Path $dir "shareguard-native.exe"
$chromiumManifest = Join-Path $dir "$HostName.chromium.json"
$firefoxManifest = Join-Path $dir "$HostName.firefox.json"
$foreignKey = $NativeHostKeys["Brave"]
$foreignValue = "C:\Elsewhere\$HostName.json"
$log = Join-Path ([System.IO.Path]::GetTempPath()) "shareguard-setup.log"

function Get-Default([string]$path) {
  $item = Get-Item -Path $path -ErrorAction SilentlyContinue
  if ($null -eq $item) { return $null }
  $item.GetValue("")
}

function Assert($condition, [string]$message) {
  if (-not $condition) { throw $message }
}

function Wait-Uninstaller {
  $deadline = (Get-Date).AddSeconds(90)
  while ((Get-Date) -lt $deadline) {
    if (-not (Get-Process | Where-Object { $_.ProcessName -like "_iu*" -or $_.ProcessName -like "unins*" })) { return }
    Start-Sleep -Milliseconds 500
  }
  throw "The uninstaller did not finish."
}

function Machine([string]$path) {
  $bytes = [System.IO.File]::ReadAllBytes($path)
  $pe = [System.BitConverter]::ToInt32($bytes, 0x3c)
  switch ([System.BitConverter]::ToUInt16($bytes, $pe + 4)) {
    0x8664 { "x64" }
    0xAA64 { "arm64" }
    default { "other" }
  }
}

$detected = @(Get-DetectedBrowsers)
$browsers = if ($detected.Count -eq 0) { $SupportedBrowsers } else { $detected }
$wanted = @($browsers | ForEach-Object { $_.Hosts } | Sort-Object -Unique)
Write-Output "Detected: $(($detected | ForEach-Object { $_.Name }) -join ', ')"
Write-Output "Expected registry keys: $($wanted -join ', ')"
$checkForeign = -not ($wanted -contains "Brave")
if ($checkForeign) {
  New-Item -Path $foreignKey -Force | Out-Null
  Set-Item -Path $foreignKey -Value $foreignValue
}

$install = Start-Process -FilePath $Setup -ArgumentList @("/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/CURRENTUSER", "/LOG=`"$log`"") -Wait -PassThru
Get-Content $log | Select-String -Pattern "detected|native host" | ForEach-Object { $_.Line }
Assert ($install.ExitCode -eq 0) "Setup exited with code $($install.ExitCode)."
Assert (Test-Path $exe) "The native helper was not installed."

$arm = $env:PROCESSOR_ARCHITECTURE -eq "ARM64" -or $env:PROCESSOR_ARCHITEW6432 -eq "ARM64"
$expectedMachine = if ($arm) { "arm64" } else { "x64" }
Assert ((Machine $exe) -eq $expectedMachine) "Installed helper is $(Machine $exe), expected $expectedMachine."
Assert (Test-Path (Join-Path $dir "Extension\Chromium\manifest.json")) "The Chromium extension was not copied."

$chromium = Get-Content -Raw $chromiumManifest | ConvertFrom-Json
$firefox = Get-Content -Raw $firefoxManifest | ConvertFrom-Json
Assert ($chromium.path -eq $exe) "Chromium manifest points at $($chromium.path)."
Assert ($firefox.path -eq $exe) "Firefox manifest points at $($firefox.path)."
Assert ($chromium.allowed_origins -contains "chrome-extension://bdkcdhphggeglifemnakdlcfbhcoempk/") "Chromium manifest has the wrong origin."
Assert ($firefox.allowed_extensions -contains "shareguard@shareguard.local") "Firefox manifest has the wrong extension ID."

foreach ($name in $NativeHostKeys.Keys) {
  $path = $NativeHostKeys[$name]
  $value = Get-Default $path
  if ($wanted -contains $name) {
    $manifest = if ($name -eq "Mozilla") { $firefoxManifest } else { $chromiumManifest }
    Assert ($value -eq $manifest) "$path is '$value', expected $manifest."
  } elseif ($name -eq "Brave" -and $checkForeign) {
    Assert ($value -eq $foreignValue) "Setup changed a registration it does not own: $path."
  } else {
    Assert ($null -eq $value) "$path was registered for a browser that is not installed."
  }
}

$hello = '{"type":"HELLO","protocolVersion":3,"minProtocolVersion":3,"client":{"browser":"chromium","extensionVersion":"0.0.0"}}'
$body = [System.Text.Encoding]::UTF8.GetBytes($hello)
$info = New-Object System.Diagnostics.ProcessStartInfo $exe
$info.RedirectStandardInput = $true
$info.RedirectStandardOutput = $true
$info.UseShellExecute = $false
$helper = [System.Diagnostics.Process]::Start($info)
$stdin = $helper.StandardInput.BaseStream
$stdin.Write([System.BitConverter]::GetBytes([int]$body.Length), 0, 4)
$stdin.Write($body, 0, $body.Length)
$stdin.Flush()
$header = New-Object byte[] 4
$stdout = $helper.StandardOutput.BaseStream
$read = 0
while ($read -lt 4) { $read += $stdout.Read($header, $read, 4 - $read) }
$length = [System.BitConverter]::ToInt32($header, 0)
$reply = New-Object byte[] $length
$read = 0
while ($read -lt $length) { $read += $stdout.Read($reply, $read, $length - $read) }
$stdin.Close()
if (-not $helper.WaitForExit(5000)) { $helper.Kill() }
$ack = [System.Text.Encoding]::UTF8.GetString($reply) | ConvertFrom-Json
Assert ($ack.type -eq "HELLO_ACK") "The installed helper answered $($ack.type)."
Write-Output "Installed helper $($ack.nativeVersion) answered HELLO_ACK on build $($ack.capabilities.windowsBuild) ($($ack.capabilities.architecture))."

$uninstaller = Join-Path $dir "unins000.exe"
Assert (Test-Path $uninstaller) "The uninstaller is missing."
Start-Process -FilePath $uninstaller -ArgumentList @("/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART") -Wait | Out-Null
Wait-Uninstaller

Assert (-not (Test-Path $exe)) "The native helper is still installed."
Assert (-not (Test-Path $chromiumManifest)) "The Chromium manifest is still present."
Assert (-not (Test-Path $firefoxManifest)) "The Firefox manifest is still present."
Assert (-not (Test-Path (Join-Path $dir "Extension"))) "The extension folder is still present."
foreach ($name in $NativeHostKeys.Keys) {
  $path = $NativeHostKeys[$name]
  if ($name -eq "Brave" -and $checkForeign) {
    Assert ((Get-Default $path) -eq $foreignValue) "Uninstall removed a registration it does not own."
    Remove-Item -Path $path -Recurse -Force
  } else {
    Assert (-not (Test-Path $path)) "$path is still registered after uninstall."
  }
}
Write-Output "Install and uninstall checks passed."
