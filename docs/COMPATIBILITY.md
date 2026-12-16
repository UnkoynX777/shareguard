English | [Português (Brasil)](./COMPATIBILITY.pt-BR.md)

# Compatibility

## Windows

| Windows | Build | Result |
| --- | --- | --- |
| Windows 11 | 22000 and later | Per-application filtering |
| Windows Server 2022 and 2025 | 20348 and later | Per-application filtering |
| Windows 10 version 2004 to 22H2 | 19041 to 19045 | Per-application filtering |
| Windows 10 version 1507 to 1909 | 10240 to 18363 | Silenced mode, described below |
| 32-bit Windows | any | The setup refuses to install |

Microsoft documents process-loopback capture from build 20348. It works from build 19041, so ShareGuard uses it there too. If activation fails on a build below 20348, the error is `UNSUPPORTED_WINDOWS`.

ShareGuard runs on x64 and ARM64. The setup carries both helpers and installs the one that matches Windows. CI builds and tests on Windows Server 2022, Windows Server 2025, and Windows 11 on ARM64, and installs and removes the setup on each of them.

### Silenced mode

Windows 10 version 1909 and earlier cannot capture audio per application. ShareGuard still never shares a blocked application:

- When nothing on the block list is running, the share carries all system audio from the default output device.
- When a blocked application is running, the share carries silence until that application exits.

The popup says so when the helper connects. A blocked application that starts during a share is silenced once the helper notices the new process, so the first moments of its sound can reach the share.

To try this mode on a newer Windows, set `SHAREGUARD_SIMULATE_LEGACY_WINDOWS=1` before the helper starts. `scripts\audio-harness.ps1 -Scenario legacy` does that and checks that nothing is shared while a blocked application plays.

## Situations

| Situation | What happens |
| --- | --- |
| Remote Desktop | The helper reports a remote session and the popup notes it. ShareGuard shares only audio that Windows plays inside that session. If Remote Desktop is set not to play audio there, the share is silent. |
| No active output device | The popup notes it. A capture that cannot open fails with `NO_AUDIO_DEVICE`, and the share keeps its video without audio. |
| Exclusive mode | An application that opens a device in WASAPI exclusive mode bypasses the Windows mixer. ShareGuard cannot hear it, so it is never shared. |
| Applications running as administrator | Not tested yet. If one is missing from the list, it cannot be blocked on its own. Please report it. |
| Windows in S mode | Windows in S mode only runs apps from the Microsoft Store, so the setup and the helper cannot run. Switch out of S mode to use ShareGuard. |
| Windows N editions | ShareGuard uses Windows Core Audio, which N editions include. The browser itself may need the Media Feature Pack for screen sharing. |

`shareguard-native.exe --probe` prints the Windows build, the architectures, whether per-application capture is available, whether this is a remote session, and whether an output device is active.

## Browsers

| Browser | Registry key the setup writes under `HKCU\Software` | Status |
| --- | --- | --- |
| Google Chrome, every channel | `Google\Chrome` | Tested |
| Microsoft Edge, every channel | `Microsoft\Edge` | Tested |
| Chromium | `Chromium` and `Google\Chrome` | Registry lookup checked |
| Brave | `BraveSoftware\Brave-Browser` and `Google\Chrome` | Not tested |
| Opera and Opera GX | `Google\Chrome` | Not tested |
| Vivaldi | `Google\Chrome` | Not tested |
| Arc | `Google\Chrome` | Not tested |
| Firefox 128 or newer | `Mozilla` | Connects, but has no audio to filter |

Each key ends in `NativeMessagingHosts\com.shareguard.native`. Chromium looks for the host under its own key and then under the Google Chrome key, so browsers built on Chromium find it under `Google\Chrome`. The Chrome 159, Edge 159, and Chromium 160 binaries contain those lookups, and Edge also reads the Chromium key.

The setup registers only the browsers it finds. Its **Also register browsers that are not installed yet** option registers every key. Uninstalling removes only keys that point at the setup's own manifests.

ShareGuard passes the site's `getDisplayMedia` options to the browser unchanged, including `systemAudio`, `windowAudio`, `selfBrowserSurface`, and `surfaceSwitching`. It only replaces an audio track the browser already returned for a screen or window share. When there is no audio track, it adds none. A tab share keeps the browser's own audio, which only contains that tab.

## Decisions

### Windows builds without per-application capture

Builds 10240 to 18363 have no process-loopback API. The options were silence while a blocked application runs, sharing everything with a warning, or an audio driver.

ShareGuard chose silence. Sharing everything would send exactly what the user asked to keep private. A driver needs kernel signing, an administrator install, and a much larger attack surface for an old Windows release.

So on those builds, a block list makes the share silent while a blocked application runs. Nothing is shared that the user blocked, and the popup explains why the audio stops.

### Firefox

Firefox 162 returns a video track and no audio track from `getDisplayMedia`, even when the site asks for audio. Mozilla's bug 1541425 for screen-share audio is still open.

The options were adding filtered system audio to every Firefox screen share, adding it per site after explicit consent, or leaving Firefox shares as they are.

ShareGuard leaves them as they are. Adding audio the site did not receive from the browser, and the user did not choose in the browser's share dialog, would surprise both. The popup tells Firefox users that there is no audio to filter yet. The page hook already checks for an audio track, so filtering starts once Firefox returns one. Per-site consent can be revisited if users ask for audio in Firefox.
