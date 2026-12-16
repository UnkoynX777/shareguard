$ErrorActionPreference = "Stop"
$version = "6.7.3"
$expected = "9c73c3bae7ed48d44112a0f48e66742c00090bdb5bef71d9d3c056c66e97b732"
$iscc = Join-Path ${env:ProgramFiles(x86)} "Inno Setup 6\ISCC.exe"
if (Test-Path $iscc) {
  Write-Output $iscc
  exit 0
}
$temp = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { [System.IO.Path]::GetTempPath() }
$installer = Join-Path $temp "innosetup-$version.exe"
Invoke-WebRequest -Uri "https://github.com/jrsoftware/issrc/releases/download/is-6_7_3/innosetup-$version.exe" -OutFile $installer
$actual = (Get-FileHash -Algorithm SHA256 $installer).Hash.ToLowerInvariant()
if ($actual -ne $expected) { throw "Inno Setup hash mismatch: $actual" }
$process = Start-Process -FilePath $installer -ArgumentList @("/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/SP-") -Wait -PassThru
if ($process.ExitCode -ne 0) { throw "Inno Setup installer exited $($process.ExitCode)" }
if (-not (Test-Path $iscc)) { throw "ISCC.exe was not found." }
Write-Output $iscc
