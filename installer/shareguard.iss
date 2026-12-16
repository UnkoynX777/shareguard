#define AppName "ShareGuard"
#define AppVersion "0.3.2"
#define AppPublisher "UnkoynX777"
#define HostName "com.shareguard.native"
#define ExtensionId "bdkcdhphggeglifemnakdlcfbhcoempk"
#define FirefoxId "shareguard@shareguard.local"
#define InstallGuide "https://github.com/UnkoynX777/shareguard/blob/main/docs/INSTALLATION.md"
#ifndef SourceDate
  #define SourceDate "2000-01-01"
#endif

[Setup]
AppId={{A7E3C1D4-6B58-4F0E-9C2A-1D5E8F0A3B71}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL=https://github.com/UnkoynX777/shareguard
AppSupportURL=https://github.com/UnkoynX777/shareguard/issues
AppUpdatesURL=https://github.com/UnkoynX777/shareguard/releases/latest
DefaultDirName={localappdata}\ShareGuard
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible or arm64
ArchitecturesInstallIn64BitMode=x64compatible or arm64
MinVersion=10.0.10240
OutputBaseFilename=ShareGuard-Setup-v{#AppVersion}
Compression=lzma2
SolidCompression=yes
UninstallDisplayName={#AppName}
UninstallDisplayIcon={app}\shareguard.ico
SetupIconFile=shareguard.ico
WizardStyle=modern
TouchDate={#SourceDate}
TouchTime=00:00:00
TimeStampsInUTC=yes

[Tasks]
Name: "allbrowsers"; Description: "Also register browsers that are not installed yet"; Flags: unchecked

[Files]
Source: "..\native\build\x64\Release\shareguard-native.exe"; DestDir: "{app}"; Flags: ignoreversion touch; Check: not IsArm64
Source: "..\native\build\arm64\Release\shareguard-native.exe"; DestDir: "{app}"; Flags: ignoreversion touch; Check: IsArm64
Source: "shareguard.ico"; DestDir: "{app}"; Flags: ignoreversion touch
Source: "..\extension\dist\chromium\*"; DestDir: "{app}\Extension\Chromium"; Flags: ignoreversion touch recursesubdirs createallsubdirs; Excludes: "*.map,*.ts,*.tsx"

[Icons]
Name: "{group}\{#AppName}"; Filename: "{win}\explorer.exe"; Parameters: "{#InstallGuide}"
Name: "{group}\Install Browser Extension"; Filename: "{win}\explorer.exe"; Parameters: """{app}\Extension\Chromium"""
Name: "{group}\Uninstall {#AppName}"; Filename: "{uninstallexe}"

[Run]
Filename: "{#InstallGuide}"; Description: "Open the installation guide"; Flags: postinstall shellexec nowait skipifsilent

[UninstallDelete]
Type: files; Name: "{app}\{#HostName}.json"
Type: files; Name: "{app}\{#HostName}.chromium.json"
Type: files; Name: "{app}\{#HostName}.firefox.json"
Type: filesandordirs; Name: "{app}\Extension"

[Code]
const
  HostSuffix = '\NativeMessagingHosts\{#HostName}';
  ChromeBase = 'Software\Google\Chrome';
  EdgeBase = 'Software\Microsoft\Edge';
  ChromiumBase = 'Software\Chromium';
  BraveBase = 'Software\BraveSoftware\Brave-Browser';
  MozillaBase = 'Software\Mozilla';

var
  RegisteredBrowsers: String;

function InstalledUnder(const RelativePath: String): Boolean;
begin
  Result :=
    FileExists(ExpandConstant('{commonpf64}\') + RelativePath) or
    FileExists(ExpandConstant('{commonpf32}\') + RelativePath) or
    FileExists(ExpandConstant('{localappdata}\') + RelativePath) or
    FileExists(ExpandConstant('{localappdata}\Programs\') + RelativePath);
end;

function StartMenuPrefixUnder(const RootKey: Integer; const Prefix: String): Boolean;
var
  Names: TArrayOfString;
  Index: Integer;
begin
  Result := False;
  if not RegGetSubkeyNames(RootKey, 'SOFTWARE\Clients\StartMenuInternet', Names) then
    Exit;
  for Index := 0 to GetArrayLength(Names) - 1 do
  begin
    if Pos(Lowercase(Prefix), Lowercase(Names[Index])) = 1 then
    begin
      Result := True;
      Exit;
    end;
  end;
end;

function StartMenuPrefix(const Prefix: String): Boolean;
begin
  Result :=
    StartMenuPrefixUnder(HKLM64, Prefix) or StartMenuPrefixUnder(HKLM32, Prefix) or StartMenuPrefixUnder(HKCU, Prefix);
end;

function PackageInstalled(const Prefix: String): Boolean;
var
  FindRec: TFindRec;
begin
  Result := FindFirst(ExpandConstant('{localappdata}\Packages\') + Prefix + '*', FindRec);
  if Result then
    FindClose(FindRec);
end;

function ChromeInstalled(): Boolean;
begin
  Result :=
    InstalledUnder('Google\Chrome\Application\chrome.exe') or InstalledUnder('Google\Chrome Beta\Application\chrome.exe') or
    InstalledUnder('Google\Chrome Dev\Application\chrome.exe') or InstalledUnder('Google\Chrome SxS\Application\chrome.exe') or
    StartMenuPrefix('Google Chrome');
end;

function EdgeInstalled(): Boolean;
begin
  Result :=
    InstalledUnder('Microsoft\Edge\Application\msedge.exe') or InstalledUnder('Microsoft\Edge Beta\Application\msedge.exe') or
    InstalledUnder('Microsoft\Edge Dev\Application\msedge.exe') or InstalledUnder('Microsoft\Edge SxS\Application\msedge.exe') or
    StartMenuPrefix('Microsoft Edge');
end;

function BraveInstalled(): Boolean;
begin
  Result := InstalledUnder('BraveSoftware\Brave-Browser\Application\brave.exe') or StartMenuPrefix('Brave');
end;

function OperaInstalled(): Boolean;
begin
  Result := InstalledUnder('Opera\opera.exe') or StartMenuPrefix('OperaStable');
end;

function OperaGXInstalled(): Boolean;
begin
  Result := InstalledUnder('Opera GX\opera.exe') or StartMenuPrefix('Opera GXStable');
end;

function VivaldiInstalled(): Boolean;
begin
  Result := InstalledUnder('Vivaldi\Application\vivaldi.exe') or StartMenuPrefix('Vivaldi');
end;

function ChromiumInstalled(): Boolean;
begin
  Result := InstalledUnder('Chromium\Application\chrome.exe') or StartMenuPrefix('Chromium');
end;

function ArcInstalled(): Boolean;
begin
  Result := PackageInstalled('TheBrowserCompany.Arc_');
end;

function FirefoxInstalled(): Boolean;
begin
  Result :=
    InstalledUnder('Mozilla Firefox\firefox.exe') or InstalledUnder('Firefox Developer Edition\firefox.exe') or
    InstalledUnder('Firefox Nightly\firefox.exe') or StartMenuPrefix('Firefox-');
end;

function OwnManifest(const Value: String): Boolean;
begin
  Result :=
    (CompareText(Value, ExpandConstant('{app}\{#HostName}.chromium.json')) = 0) or
    (CompareText(Value, ExpandConstant('{app}\{#HostName}.firefox.json')) = 0);
end;

procedure RemoveHost(const Base: String);
var
  Current: String;
begin
  if RegQueryStringValue(HKCU, Base + HostSuffix, '', Current) and OwnManifest(Current) then
  begin
    RegDeleteKeyIncludingSubkeys(HKCU, Base + HostSuffix);
    Log('Removed native host from HKCU\' + Base);
  end;
end;

procedure SetHost(const Base, Manifest: String; const Wanted: Boolean);
begin
  if Wanted then
  begin
    RegWriteStringValue(HKCU, Base + HostSuffix, '', ExpandConstant('{app}\') + Manifest);
    Log('Registered native host in HKCU\' + Base);
  end
  else
    RemoveHost(Base);
end;

procedure Note(const Name: String; const Found: Boolean);
begin
  if not Found then
    Exit;
  Log(Name + ' detected');
  if RegisteredBrowsers <> '' then
    RegisteredBrowsers := RegisteredBrowsers + ', ';
  RegisteredBrowsers := RegisteredBrowsers + Name;
end;

procedure RegisterBrowsers();
var
  All, Chrome, Edge, Brave, Opera, OperaGX, Vivaldi, Chromium, Arc, Firefox: Boolean;
begin
  Chrome := ChromeInstalled();
  Edge := EdgeInstalled();
  Brave := BraveInstalled();
  Opera := OperaInstalled();
  OperaGX := OperaGXInstalled();
  Vivaldi := VivaldiInstalled();
  Chromium := ChromiumInstalled();
  Arc := ArcInstalled();
  Firefox := FirefoxInstalled();
  RegisteredBrowsers := '';
  Note('Google Chrome', Chrome);
  Note('Microsoft Edge', Edge);
  Note('Brave', Brave);
  Note('Opera', Opera);
  Note('Opera GX', OperaGX);
  Note('Vivaldi', Vivaldi);
  Note('Chromium', Chromium);
  Note('Arc', Arc);
  Note('Mozilla Firefox', Firefox);
  All := WizardIsTaskSelected('allbrowsers') or (RegisteredBrowsers = '');
  if All then
    RegisteredBrowsers := 'every supported browser';
  SetHost(ChromeBase, '{#HostName}.chromium.json', All or Chrome or Brave or Opera or OperaGX or Vivaldi or Chromium or Arc);
  SetHost(EdgeBase, '{#HostName}.chromium.json', All or Edge);
  SetHost(ChromiumBase, '{#HostName}.chromium.json', All or Chromium);
  SetHost(BraveBase, '{#HostName}.chromium.json', All or Brave);
  SetHost(MozillaBase, '{#HostName}.firefox.json', All or Firefox);
end;

procedure WriteHostManifest(const FileName, Body: String);
begin
  SaveStringToFile(ExpandConstant('{app}\') + FileName, Body, False);
end;

function EscapeJsonPath(const Value: String): String;
var
  Index: Integer;
begin
  Result := '';
  for Index := 1 to Length(Value) do
  begin
    if Value[Index] = '\' then
      Result := Result + '\\'
    else
      Result := Result + Value[Index];
  end;
end;

procedure WriteNativeManifests();
var
  ExePath: String;
  Common: String;
  ChromiumJson: String;
  FirefoxJson: String;
begin
  ExePath := EscapeJsonPath(ExpandConstant('{app}\shareguard-native.exe'));
  Common :=
    '{' + #13#10 +
    '  "name": "{#HostName}",' + #13#10 +
    '  "description": "ShareGuard native audio helper",' + #13#10 +
    '  "path": "' + ExePath + '",' + #13#10 +
    '  "type": "stdio",' + #13#10;
  ChromiumJson :=
    Common +
    '  "allowed_origins": [' + #13#10 +
    '    "chrome-extension://{#ExtensionId}/"' + #13#10 +
    '  ]' + #13#10 +
    '}' + #13#10;
  FirefoxJson :=
    Common +
    '  "allowed_extensions": [' + #13#10 +
    '    "{#FirefoxId}"' + #13#10 +
    '  ]' + #13#10 +
    '}' + #13#10;
  WriteHostManifest('{#HostName}.chromium.json', ChromiumJson);
  WriteHostManifest('{#HostName}.firefox.json', FirefoxJson);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    WriteNativeManifests();
    RegisterBrowsers();
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then
  begin
    RemoveHost(ChromeBase);
    RemoveHost(EdgeBase);
    RemoveHost(ChromiumBase);
    RemoveHost(BraveBase);
    RemoveHost(MozillaBase);
  end;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpFinished then
  begin
    WizardForm.FinishedHeadingLabel.Caption := 'ShareGuard was installed successfully.';
    WizardForm.FinishedLabel.Caption :=
      'Registered for ' + RegisteredBrowsers + '.' + #13#10 + #13#10 +
      'One final step: add the ShareGuard extension to your browser.' + #13#10 + #13#10 +
      'Chromium browsers load this folder with Developer mode and Load unpacked:' + #13#10 +
      ExpandConstant('{app}\Extension\Chromium') + #13#10 + #13#10 +
      'Firefox uses the signed extension from the GitHub release. The installation guide explains both.';
  end;
end;
