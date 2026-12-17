param(
  [ValidateSet("x64", "arm64")]
  [string[]]$Presets = @("x64"),
  [switch]$SkipNative,
  [switch]$SkipInstaller
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$work = Join-Path ([System.IO.Path]::GetTempPath()) "shareguard-reproducible"
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
New-Item -ItemType Directory -Force -Path $work | Out-Null
$results = [System.Collections.Generic.List[object]]::new()

function Get-TreeHash([string]$folder) {
  $lines = Get-ChildItem $folder -Recurse -File |
    Sort-Object { $_.FullName.Substring($folder.Length).Replace("\", "/") } -Culture "" |
    ForEach-Object { "$((Get-FileHash -Algorithm SHA256 $_.FullName).Hash)  $($_.FullName.Substring($folder.Length).Replace('\', '/'))" }
  $bytes = [System.Text.Encoding]::UTF8.GetBytes(($lines -join "`n"))
  $stream = [System.IO.MemoryStream]::new($bytes)
  try { (Get-FileHash -Algorithm SHA256 -InputStream $stream).Hash } finally { $stream.Dispose() }
}

function Add-Result([string]$name, [string]$first, [string]$second) {
  $results.Add([pscustomobject]@{ Artifact = $name; First = $first.Substring(0, 16); Second = $second.Substring(0, 16); Same = $first -eq $second })
}

function Invoke-Checked([scriptblock]$block, [string]$what) {
  & $block
  if ($LASTEXITCODE -ne 0) { throw "$what failed with exit code $LASTEXITCODE" }
}

function Update-Timestamps([string]$folder) {
  $now = Get-Date
  Get-ChildItem $folder -Recurse -File | ForEach-Object { $_.LastWriteTimeUtc = $now.ToUniversalTime() }
}

$extension = Join-Path $root "extension"
Push-Location $extension
try {
  Invoke-Checked { npm run build --silent | Out-Null } "Extension build"
  $firstDist = Get-TreeHash (Join-Path $extension "dist")
  $firstZip = (Get-FileHash -Algorithm SHA256 (& (Join-Path $PSScriptRoot "package-release.ps1"))).Hash
  Copy-Item (Join-Path $extension "dist") (Join-Path $work "dist-first") -Recurse
  Remove-Item (Join-Path $extension "dist") -Recurse -Force
  Start-Sleep -Seconds 2
  Invoke-Checked { npm run build --silent | Out-Null } "Extension build"
  Add-Result "extension dist" $firstDist (Get-TreeHash (Join-Path $extension "dist"))
  Add-Result "Chromium zip" $firstZip (Get-FileHash -Algorithm SHA256 (& (Join-Path $PSScriptRoot "package-release.ps1"))).Hash
} finally {
  Pop-Location
}

if (-not $SkipNative) {
  foreach ($preset in $Presets) {
    $exe = Join-Path $root "native\build\$preset\Release\shareguard-native.exe"
    Invoke-Checked { & (Join-Path $PSScriptRoot "build-native.ps1") -Preset $preset } "Native $preset build"
    $first = (Get-FileHash -Algorithm SHA256 $exe).Hash
    $other = Join-Path $work "native-$preset"
    Invoke-Checked { & (Join-Path $PSScriptRoot "build-native.ps1") -Preset $preset -BinaryDir $other } "Native $preset build in $other"
    Add-Result "helper $preset" $first (Get-FileHash -Algorithm SHA256 (Join-Path $other "Release\shareguard-native.exe")).Hash
  }
}

$iscc = Join-Path ${env:ProgramFiles(x86)} "Inno Setup 6\ISCC.exe"
if ($SkipInstaller) {
  Write-Output "Installer check skipped."
} elseif (-not (Test-Path $iscc)) {
  Write-Output "Installer check skipped: Inno Setup is not installed."
} else {
  $first = Join-Path $work "setup-first"
  $second = Join-Path $work "setup-second"
  & (Join-Path $PSScriptRoot "compile-installer.ps1") -OutputDir $first
  Start-Sleep -Seconds 2
  Update-Timestamps (Join-Path $extension "dist\chromium")
  foreach ($preset in "x64", "arm64") {
    $folder = Join-Path $root "native\build\$preset\Release"
    if (Test-Path $folder) { Update-Timestamps $folder }
  }
  & (Join-Path $PSScriptRoot "compile-installer.ps1") -OutputDir $second
  $name = (Get-ChildItem $first -Filter "ShareGuard-Setup-v*.exe" | Select-Object -First 1).Name
  Add-Result "setup" (Get-FileHash -Algorithm SHA256 (Join-Path $first $name)).Hash (Get-FileHash -Algorithm SHA256 (Join-Path $second $name)).Hash
}

$results | Format-Table -AutoSize | Out-String | Write-Output
if ($results | Where-Object { -not $_.Same }) {
  throw "Some artifacts differ between two builds of the same commit."
}
Remove-Item $work -Recurse -Force
Write-Output "All artifacts are reproducible."
