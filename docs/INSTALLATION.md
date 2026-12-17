English | [Português (Brasil)](./INSTALLATION.pt-BR.md)

# Installing ShareGuard

ShareGuard on Windows has two parts.

1. ShareGuard Native, installed by the Windows setup.
2. The ShareGuard browser extension, added in the browser afterward.

The setup configures the native component. It does not install the extension inside the browser. The extension is distributed from GitHub, so the browser asks you to add it yourself.

## Before you start

- Windows 10 or 11 on x64 or ARM64. 32-bit Windows is not supported. Filtering per application needs Windows 10 version 2004 or later; older builds use the silenced mode described in [COMPATIBILITY.md](./COMPATIBILITY.md).
- Google Chrome 116 or newer, current Microsoft Edge, Brave, Opera, Opera GX, Vivaldi, Chromium, Arc, or Firefox 140 or newer. [COMPATIBILITY.md](./COMPATIBILITY.md) says which ones are tested.

Firefox ESR 115 is not supported.

Download only from [github.com/UnkoynX777/shareguard/releases](https://github.com/UnkoynX777/shareguard/releases).

## Step 1 — Install ShareGuard

1. Open the [latest release](https://github.com/UnkoynX777/shareguard/releases/latest).
2. Download `ShareGuard-Setup-vX.Y.Z.exe`.
3. Run it and finish the setup.

The setup does not need an administrator account. It installs the native helper for the current Windows user, the ARM64 build on ARM64 Windows, and copies the Chromium extension files to:

```text
%LOCALAPPDATA%\ShareGuard\Extension\Chromium
```

The setup registers the helper only for the browsers it finds, and its last page lists them. If you install another browser later, run the setup again, or select **Also register browsers that are not installed yet** during setup.

On the last page, ShareGuard tells you the extension is still required. Leave **Open the installation guide** selected if you want this page again.

The setup is not code-signed, so Windows SmartScreen can say it protected your PC. Select **More info**, then **Run anyway**. Official builds are only the files on the GitHub Release above. If you want to check the file before you run it, compare its SHA-256 with `SHA256SUMS.txt` from that same release:

```powershell
Get-FileHash .\ShareGuard-Setup-vX.Y.Z.exe -Algorithm SHA256
```

Do not run a setup that came from somewhere else because a warning appeared, and do not run one that came from somewhere else because the warning did not appear.

After setup, quit your browsers completely, including any tray icon, then open the browser again.

## Step 2 — Install the browser extension

### Chrome

Because ShareGuard is distributed directly through GitHub instead of a browser store, Chrome requires Developer mode to load the extension manually.

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select this folder:

```text
%LOCALAPPDATA%\ShareGuard\Extension\Chromium
```

The Start menu entry **ShareGuard → Install Browser Extension** opens that folder. Select the folder itself. Do not select a zip file.

5. Pin ShareGuard to the toolbar.
6. Open ShareGuard.

Keep that folder. If you delete it, Chrome no longer has the extension files.

`ShareGuard-Chromium-vX.Y.Z.zip` on the release is the same extension. Extract it first. After extraction, the folder `ShareGuard-Chromium` contains `manifest.json`. Load that folder. Do not load the zip.

### Edge

Edge uses the same Chromium extension. There is no separate Edge download.

1. Install ShareGuard Setup.
2. Open `edge://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked**.
5. Select `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`.
6. Pin ShareGuard.

### Brave, Opera, Opera GX, Vivaldi, Chromium, and Arc

These browsers use the same Chromium extension and the same steps: open the extensions page, turn on **Developer mode**, click **Load unpacked**, and select `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`.

| Browser | Extensions page |
| --- | --- |
| Brave | `brave://extensions` |
| Opera and Opera GX | `opera://extensions` |
| Vivaldi | `vivaldi://extensions` |
| Chromium and Arc | `chrome://extensions` |

### Firefox

Firefox stable does not keep an unsigned extension after you install it. The user package is `ShareGuard-Firefox-vX.Y.Z.xpi` from the GitHub Release. That file is signed by Mozilla for distribution from GitHub. It is not a public store listing.

If the release notes say the Firefox package is unavailable, there is no Firefox file to install for that version.

Firefox does not include system audio in screen sharing yet, so ShareGuard has nothing to filter there. The popup says so. Filtering starts on its own once Firefox shares audio.

1. Install ShareGuard Setup.
2. Download `ShareGuard-Firefox-vX.Y.Z.xpi` from the same release as the setup.
3. Open Firefox.
4. Open **Add-ons and themes** (`about:addons`).
5. Open the settings menu (the gear).
6. Choose **Install Add-on From File**.
7. Select `ShareGuard-Firefox-vX.Y.Z.xpi`.
8. Click **Add**.

Do not load a zip, and do not use a temporary add-on, for a normal install.

## Step 3 — Verify ShareGuard

Open the ShareGuard extension.

The first line should read **Protecting**, with your running applications listed below it. The setup guide that opens after installing the extension also turns its first step green once the helper is connected.

If you see that, installation is complete.

The second line reads **Not sharing** until a screen share starts, then **Sharing on** and the site's name. If the popup says **ShareGuard for Windows is not connected**, see [Troubleshooting](./TROUBLESHOOTING.md).

## Updating

Download the newer `ShareGuard-Setup-vX.Y.Z.exe` from the [latest release](https://github.com/UnkoynX777/shareguard/releases/latest) and run it. It replaces the native helper and the files in `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`. That path does not change with the version number, so Chromium browsers keep pointing at the same folder.

Then open the browser's extensions page, find ShareGuard, and click **Reload**. Restart the browser if it was already running during setup.

Your block list stays in the browser.

Firefox does not update from that folder. Download the newer `ShareGuard-Firefox-vX.Y.Z.xpi` from the same release and install it from a file over the previous add-on.

There is no separate updater.

## Uninstalling

Use Windows Settings, Apps, ShareGuard. You can also use **ShareGuard → Uninstall ShareGuard** in the Start menu.

That removes the native helper, the Native Messaging registrations the setup created, the extension files under `%LOCALAPPDATA%\ShareGuard\Extension`, and the Start menu shortcuts.

A Chromium browser can still list ShareGuard after that, because the setup does not edit the browser profile. Open the extensions page and remove ShareGuard there. Firefox: remove it from **Add-ons and themes**.

## Troubleshooting

See [TROUBLESHOOTING.md](./TROUBLESHOOTING.md).

## Why isn't ShareGuard in the browser stores?

ShareGuard is distributed only through GitHub, and there are no plans to list it in a store. The extension source and the release packages are public in this repository, and each release can be rebuilt from its tag to check that the files match.
