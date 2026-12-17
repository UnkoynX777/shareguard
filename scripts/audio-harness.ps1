param(
  [ValidateSet("steady", "late-start", "mix", "device", "resume", "legacy", "mute")]
  [string]$Scenario = "steady",
  [ValidateRange(2, 30)]
  [int]$Seconds = 6,
  [ValidateRange(0.001, 1.0)]
  [double]$Amplitude = 0.05,
  [string]$Helper = "",
  [string]$CaptureHelper = "",
  [string]$OutputDirectory = (Join-Path ([System.IO.Path]::GetTempPath()) "shareguard-harness")
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
if (-not $Helper) {
  $Helper = Join-Path $root "native\build\x64\Release\shareguard-native.exe"
}
if (-not (Test-Path $Helper)) {
  throw "Build the native helper first: scripts\build-native.ps1"
}
if (-not $CaptureHelper) {
  $CaptureHelper = $Helper
}

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$tones = @(
  @{ Name = "sg-tone-allowed-a.exe"; Frequency = 500; Blocked = $false },
  @{ Name = "sg-tone-blocked.exe"; Frequency = 1200; Blocked = $true },
  @{ Name = "sg-tone-allowed-b.exe"; Frequency = 2600; Blocked = $false }
)
if ($Scenario -eq "device") {
  $tones[2].OtherDevice = $true
}
if ($Scenario -eq "resume") {
  $tones[2].StartAfter = 2000
}
if ($Scenario -eq "mix" -or $Scenario -eq "resume") {
  $tones += @{ Name = "sg-tone-blocked-b.exe"; Frequency = 900; Blocked = $true }
}
foreach ($tone in $tones) {
  $tone.Path = Join-Path $OutputDirectory $tone.Name
  Copy-Item $Helper $tone.Path -Force
}

$culture = [System.Globalization.CultureInfo]::InvariantCulture
function Start-Tone($tone, [int]$duration) {
  $arguments = @("--tone-only", "--frequency", $tone.Frequency.ToString($culture), "--amplitude",
    $Amplitude.ToString($culture), "--seconds", $duration.ToString($culture))
  if ($tone.OtherDevice) { $arguments += "--other-device" }
  if ($tone.StartAfter) { $arguments += @("--start-after", $tone.StartAfter.ToString($culture)) }
  Start-Process -FilePath $tone.Path -ArgumentList $arguments -NoNewWindow -PassThru
}

$wav = Join-Path $OutputDirectory "$Scenario.wav"
$captureArguments = @("--capture-wav", "`"$wav`"", "--seconds", $Seconds)
foreach ($tone in ($tones | Where-Object { $_.Blocked })) {
  $captureArguments += @("--block", $tone.Name)
}
if ($Scenario -eq "mute") {
  $captureArguments += "--mute-all"
}
$toneDuration = [Math]::Min(30, $Seconds + 4)
$running = @()
if ($Scenario -eq "legacy") {
  $env:SHAREGUARD_SIMULATE_LEGACY_WINDOWS = "1"
}

try {
  if ($Scenario -eq "device") {
    $running = $tones | Where-Object { -not $_.Blocked } | ForEach-Object { Start-Tone $_ $toneDuration }
    Start-Sleep -Milliseconds 700
    $capture = Start-Process -FilePath $CaptureHelper -ArgumentList $captureArguments -NoNewWindow -PassThru -Wait
  } elseif ($Scenario -ne "late-start") {
    $running = $tones | ForEach-Object { Start-Tone $_ $toneDuration }
    Start-Sleep -Milliseconds 700
    $capture = Start-Process -FilePath $CaptureHelper -ArgumentList $captureArguments -NoNewWindow -PassThru -Wait
  } else {
    $running = $tones | Where-Object { -not $_.Blocked } | ForEach-Object { Start-Tone $_ $toneDuration }
    Start-Sleep -Milliseconds 700
    $capture = Start-Process -FilePath $CaptureHelper -ArgumentList $captureArguments -NoNewWindow -PassThru
    $null = $capture.Handle
    Start-Sleep -Seconds 2
    $running += $tones | Where-Object { $_.Blocked } | ForEach-Object { Start-Tone $_ $toneDuration }
    $capture.WaitForExit()
  }
  if ($capture.ExitCode -ne 0) {
    throw "The capture exited with code $($capture.ExitCode)."
  }
} finally {
  Remove-Item Env:SHAREGUARD_SIMULATE_LEGACY_WINDOWS -ErrorAction SilentlyContinue
  foreach ($process in $running) {
    if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
  }
}

$expected = ($tones | Where-Object { -not $_.Blocked } | ForEach-Object { $_.Frequency }) -join ","
$forbidden = ($tones | Where-Object { $_.Blocked } | ForEach-Object { $_.Frequency }) -join ","
if ($Scenario -eq "legacy" -or $Scenario -eq "mute") {
  $forbidden = ($tones | ForEach-Object { $_.Frequency }) -join ","
  $expected = ""
}
$switchGap = if ($Scenario -eq "late-start") { 300 } else { 0 }
$analysis = @($wav, "--forbid", $forbidden, "--control", "1700,3500", "--switch-gap-ms", $switchGap)
if ($expected) { $analysis += @("--expect", $expected) }
node (Join-Path $PSScriptRoot "analyze-wav.mjs") @analysis
exit $LASTEXITCODE
