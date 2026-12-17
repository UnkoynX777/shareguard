English | [Português (Brasil)](./README.pt-BR.md)

<p align="center">
  <img src="extension/public/icons/icon128.png" width="96" alt="ShareGuard icon">
</p>

<h1 align="center">ShareGuard</h1>

<p align="center">
  Share your screen. Keep private apps private.
</p>

<p align="center">
  Filter application audio from browser screen sharing without muting what you hear locally.
</p>

<p align="center">
  <a href="https://github.com/UnkoynX777/shareguard/releases/latest"><img alt="GitHub release" src="https://img.shields.io/github/v/release/UnkoynX777/shareguard?display_name=tag"></a>
  <a href="https://github.com/UnkoynX777/shareguard/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/UnkoynX777/shareguard/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/platform-Windows%20x64-blue">
  <img alt="Chrome, Edge, and Firefox" src="https://img.shields.io/badge/browsers-Chrome%20%C2%B7%20Edge%20%C2%B7%20Firefox-blue">
</p>

<p align="center">
  <a href="https://github.com/UnkoynX777/shareguard/releases/latest"><strong>Download for Windows</strong></a>
  ·
  <a href="./docs/INSTALLATION.md">Installation</a>
  ·
  <a href="https://github.com/UnkoynX777/shareguard/releases">All releases</a>
</p>

ShareGuard lets you choose which Windows applications can be heard in a browser screen share. A blocked application stays audible to you. It is removed from the audio sent to the site. The video is left as it is.

Free and open source. Processing stays on your computer. There is no account and no audio upload.

## Download

Get the latest ShareGuard release for Windows.

[Download ShareGuard](https://github.com/UnkoynX777/shareguard/releases/latest)

Run `ShareGuard-Setup-vX.Y.Z.exe`. It installs the native helper and copies the Chromium extension into a fixed folder for your user. After installing, add the extension in the browser:

Chrome · Edge · Firefox

[Installation guide](./docs/INSTALLATION.md)

Windows 10 or 11, 64-bit. Chrome 116+, current Edge, or Firefox 128+. Official files are only on that GitHub Release. `SHA256SUMS.txt` is there if you want to check a download. The setup is not code-signed, so Windows SmartScreen may warn before it runs. The build is reproducible, so anyone can rebuild a release and compare.

## What you hear and what viewers hear

| Application | You hear | Viewers hear |
| --- | --- | --- |
| Discord | Yes | No, if you set it to Blocked |
| Spotify | Yes | No, if you set it to Blocked |
| Game | Yes | Yes, while it stays Allowed |
| Browser | Yes | Yes, while it stays Allowed |

Those names are examples. ShareGuard does not treat any executable specially. It lists what is running.

## Features

- Block or allow each application by executable name
- Local playback stays unchanged
- The process list updates while a share is active, with each application's icon and a live level meter
- An application that starts during a share is silenced before it can be heard
- Rules remain when the application restarts with a new process ID
- Profiles, each with its own block list
- Mute the whole share with one shortcut
- Fails closed: if protection cannot be enforced, viewers get no audio rather than the wrong audio
- One helper for Chrome, Edge, and Firefox, on x64 and ARM64
- WASAPI process loopback, not a virtual audio cable
- No cloud processing

## Quick start

1. Download and install ShareGuard from the [latest release](https://github.com/UnkoynX777/shareguard/releases/latest).
2. Add the browser extension. [Installation guide](./docs/INSTALLATION.md).
3. Follow the setup guide the extension opens. Its first step turns green once the helper is connected.
4. Open ShareGuard from the toolbar and set unwanted applications to Blocked.
5. Start a screen share that includes audio.

## Browser support

| Browser | Extension | Installation |
| --- | --- | --- |
| Google Chrome | Chromium | Manual |
| Microsoft Edge | Chromium | Manual |
| Brave, Opera, Opera GX, Vivaldi, Chromium, Arc | Chromium | Manual, not tested yet |
| Mozilla Firefox | Firefox | Signed XPI, no audio to filter yet |

Chromium browsers use Developer mode and Load unpacked on the folder the setup installs. Firefox uses the signed XPI from the same release, when that file is published. Firefox ESR 115 is not supported. Details are in the [installation guide](./docs/INSTALLATION.md).

## Windows support

| Windows | Result | How it was verified |
| --- | --- | --- |
| Windows 11, x64 | Per-application filtering | Every audio harness scenario, build 26300 |
| Windows 11, ARM64 | Per-application filtering | CI: build, unit tests, setup install and removal |
| Windows Server 2022 and 2025 | Per-application filtering | CI: build, unit tests with AddressSanitizer, setup install and removal |
| Windows 10 version 2004 to 22H2 | Per-application filtering | Not tested on a real machine yet |
| Windows 10 version 1909 and earlier | Silenced mode: a share is silent while a blocked application runs | Simulated on Windows 11 with the `legacy` harness scenario |
| 32-bit Windows | Not supported | The setup refuses to install |

Remote Desktop, missing output devices, exclusive mode, and S mode are covered in [COMPATIBILITY.md](./docs/COMPATIBILITY.md). The reasons behind these choices are in the [decision records](./docs/adr/README.md).

## How to use

The popup opens with one sentence on what is happening, such as Protecting, 2 apps blocked, Sharing on meet.example. Below it are a protection switch, a search box (press `/` to focus it), and Allowed or Blocked on each row. Applications are grouped into Playing now, Blocked, and Other applications. A blocked executable that is closed stays under Blocked. Show background processes reveals entries that are otherwise hidden because they have no window and no audio. Each row shows the application's icon and, while it plays, a level meter that turns red when the application is blocked.

Profiles such as Meeting, Game, and Stream each keep their own block list. Pick one next to the search box and its list applies at once, also during a share. Settings lists the profiles, the blocked applications, the shortcut, and diagnostics you can copy.

A new application is Allowed until its executable is blocked, including one that runs in the tray without a window. Changing the list during a share updates the capture. Closing the popup does not stop the share.

The toolbar icon shows the state: purple when protecting, gray when off, a green dot during a share, and an amber dot when something needs attention. During a share the popup names each site receiving filtered audio, with a Stop button.

Mute share silences the whole share at once, whatever the list says, and the icon shows MUTE. The shortcut is Alt+Shift+M and works without opening the popup; the browser's extension shortcuts page can change it. The share is unmuted when it ends. Sharing a browser tab keeps that tab's own audio; ShareGuard filters screen and window shares.

If protection cannot be enforced, ShareGuard removes the shared audio and keeps the video. If the share has no audio track, it does not add one. Cancelling the screen picker still returns the browser's original error to the site.

## How it works

Browser extensions cannot capture per-process Windows audio. ShareGuard uses a small open-source helper, `shareguard-native.exe`, to talk to Windows Core Audio. The browser starts that helper through Native Messaging. The extension replaces the audio track of `getDisplayMedia` with a track built in the page. Your speakers and the Windows volume mixer are not changed.

```mermaid
flowchart LR
  apps[Windows applications] --> helper[Native helper]
  helper --> extension[Browser extension]
  extension --> share[Screen share]
```

More detail is in [Architecture](./docs/ARCHITECTURE.md).

## Privacy

ShareGuard processes application names and audio routing on your computer. There is no ShareGuard account, analytics, or telemetry. Shared audio is sent to the website you are sharing with, as it would be without ShareGuard, after the filter is applied. It is not uploaded to a ShareGuard server.

The helper log, when debug is enabled, does not contain audio samples.

## Building

Users do not need this section. Developers:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-native.ps1
cd extension
npm ci
npm run build
```

[Building](./docs/BUILDING.md) · [Development](./docs/DEVELOPMENT.md) · [Contributing](./CONTRIBUTING.md)

## Troubleshooting

If the popup says **ShareGuard for Windows is not connected**, start with [Troubleshooting](./docs/TROUBLESHOOTING.md). Settings has a Diagnostics section you can copy into an issue. Security reports go to [SECURITY.md](./SECURITY.md), not to a public issue.

## Roadmap

Available now: per-application filtering, profiles, level meters, a share mute shortcut, a per-user Windows setup for x64 and ARM64, and browser extension packages from GitHub Releases.

Not planned: code signing and browser store listings. ShareGuard ships only through GitHub Releases, and every release can be rebuilt byte for byte from its tag. A Firefox package is published only after Mozilla signs it for that release, because Firefox installs nothing unsigned.

## Why isn't ShareGuard in the browser stores?

ShareGuard is distributed only through GitHub, and there are no plans to list it in a store. The extension source and the release packages are public in this repository, and [decision record 13](./docs/adr/0013-github-only-reproducible-releases.md) explains why.

Documentation is available in English and Brazilian Portuguese. The rules are in [Documentation](./docs/DOCUMENTATION.md).

## License

[MIT](./LICENSE). Created and maintained by [UnkoynX777](https://github.com/UnkoynX777). The [LICENSE](./LICENSE) file is the official license text and stays in English.
