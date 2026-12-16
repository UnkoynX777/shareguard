$HostName = "com.shareguard.native"

$NativeHostKeys = [ordered]@{
  Chrome = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"
  Edge = "HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\$HostName"
  Chromium = "HKCU:\Software\Chromium\NativeMessagingHosts\$HostName"
  Brave = "HKCU:\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\$HostName"
  Mozilla = "HKCU:\Software\Mozilla\NativeMessagingHosts\$HostName"
}

$SupportedBrowsers = @(
  @{ Name = "Google Chrome"; Hosts = @("Chrome"); Paths = @("Google\Chrome\Application\chrome.exe", "Google\Chrome Beta\Application\chrome.exe", "Google\Chrome Dev\Application\chrome.exe", "Google\Chrome SxS\Application\chrome.exe"); StartMenu = "Google Chrome" },
  @{ Name = "Microsoft Edge"; Hosts = @("Edge"); Paths = @("Microsoft\Edge\Application\msedge.exe", "Microsoft\Edge Beta\Application\msedge.exe", "Microsoft\Edge Dev\Application\msedge.exe", "Microsoft\Edge SxS\Application\msedge.exe"); StartMenu = "Microsoft Edge" },
  @{ Name = "Brave"; Hosts = @("Brave", "Chrome"); Paths = @("BraveSoftware\Brave-Browser\Application\brave.exe"); StartMenu = "Brave" },
  @{ Name = "Opera"; Hosts = @("Chrome"); Paths = @("Opera\opera.exe"); StartMenu = "OperaStable" },
  @{ Name = "Opera GX"; Hosts = @("Chrome"); Paths = @("Opera GX\opera.exe"); StartMenu = "Opera GXStable" },
  @{ Name = "Vivaldi"; Hosts = @("Chrome"); Paths = @("Vivaldi\Application\vivaldi.exe"); StartMenu = "Vivaldi" },
  @{ Name = "Chromium"; Hosts = @("Chromium", "Chrome"); Paths = @("Chromium\Application\chrome.exe"); StartMenu = "Chromium" },
  @{ Name = "Arc"; Hosts = @("Chrome"); Package = "TheBrowserCompany.Arc_" },
  @{ Name = "Mozilla Firefox"; Hosts = @("Mozilla"); Paths = @("Mozilla Firefox\firefox.exe", "Firefox Developer Edition\firefox.exe", "Firefox Nightly\firefox.exe"); StartMenu = "Firefox-" }
)

function Test-BrowserInstalled($browser) {
  $roots = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA, (Join-Path $env:LOCALAPPDATA "Programs")) | Where-Object { $_ }
  foreach ($relative in @($browser.Paths)) {
    if (-not $relative) { continue }
    foreach ($root in $roots) {
      if (Test-Path (Join-Path $root $relative)) { return $true }
    }
  }
  if ($browser.StartMenu) {
    foreach ($hive in @("HKLM:\SOFTWARE\Clients\StartMenuInternet", "HKLM:\SOFTWARE\WOW6432Node\Clients\StartMenuInternet", "HKCU:\SOFTWARE\Clients\StartMenuInternet")) {
      if (Get-ChildItem $hive -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -like "$($browser.StartMenu)*" }) { return $true }
    }
  }
  if ($browser.Package) {
    if (Get-ChildItem (Join-Path $env:LOCALAPPDATA "Packages") -Directory -Filter "$($browser.Package)*" -ErrorAction SilentlyContinue) { return $true }
  }
  return $false
}

function Get-DetectedBrowsers {
  $SupportedBrowsers | Where-Object { Test-BrowserInstalled $_ }
}
