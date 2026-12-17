param(
  [ValidateSet("x64", "x64-asan", "arm64")]
  [string]$Preset = "x64",
  [switch]$Test,
  [string]$BinaryDir = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$vswhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
if (-not (Test-Path $vswhere)) {
  throw "Visual Studio Installer (vswhere.exe) was not found."
}
$armHost = $env:PROCESSOR_ARCHITECTURE -eq "ARM64" -or $env:PROCESSOR_ARCHITEW6432 -eq "ARM64"
$component = if ($armHost) { "Microsoft.VisualStudio.Component.VC.Tools.ARM64" } else { "Microsoft.VisualStudio.Component.VC.Tools.x86.x64" }
$install = & $vswhere -latest -products * -requires $component -property installationPath
if (-not $install) {
  throw "Visual Studio with the Desktop development with C++ workload was not found."
}

if (-not $env:VCPKG_ROOT) {
  $bundled = Join-Path $install "VC\vcpkg"
  if ($env:VCPKG_INSTALLATION_ROOT) {
    $env:VCPKG_ROOT = $env:VCPKG_INSTALLATION_ROOT
  } elseif (Test-Path (Join-Path $bundled "scripts\buildsystems\vcpkg.cmake")) {
    $env:VCPKG_ROOT = $bundled
  } else {
    throw "vcpkg was not found. Install vcpkg and set VCPKG_ROOT."
  }
}

$vcvars = if ($Preset -eq "arm64") {
  if ($armHost) { "vcvarsarm64.bat" } else { "vcvarsamd64_arm64.bat" }
} else {
  if ($armHost) { "vcvarsarm64_amd64.bat" } else { "vcvars64.bat" }
}
$vcvarsPath = Join-Path $install "VC\Auxiliary\Build\$vcvars"
$buildPreset = switch ($Preset) {
  "x64" { "x64-release" }
  "x64-asan" { "x64-asan" }
  "arm64" { "arm64-release" }
}
$testPreset = if ($Preset -eq "x64") { "x64-release" } else { $Preset }
$env:PATH = "$(Split-Path -Parent $vswhere);$env:PATH"

$commands = @("cmake --preset $Preset", "cmake --build --preset $buildPreset")
if ($BinaryDir) {
  if ($Test) {
    throw "-Test runs only in the preset build folder."
  }
  $configuration = if ($Preset -eq "x64-asan") { "Debug" } else { "Release" }
  $commands = @("cmake --preset $Preset -B `"$BinaryDir`"", "cmake --build `"$BinaryDir`" --config $configuration --target shareguard-native")
}
if ($Test) {
  if ($Preset -eq "arm64" -and -not $armHost) {
    throw "ARM64 tests run only on an ARM64 host."
  }
  $commands += "ctest --preset $testPreset"
}

Push-Location (Join-Path $root "native")
try {
  cmd /c "call `"$vcvarsPath`" >nul && $($commands -join ' && ')"
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
} finally {
  Pop-Location
}
