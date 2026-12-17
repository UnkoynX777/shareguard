English | [Português (Brasil)](./CHANGELOG.pt-BR.md)

# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Firefox 140 or newer is required, the first version that reads the data collection declaration Mozilla requires for signing. Firefox 128 to 139 are no longer supported by Mozilla.
- Development tools updated: ESLint 10, web-ext 10, globals 17, and the Chrome type definitions 0.3. GitHub Actions use checkout, setup-node, and upload-artifact v7.

### Fixed

- `SHA256SUMS.txt` in a release uses Unix line endings, so `sha256sum -c SHA256SUMS.txt` works as published.

## [0.4.0] - 2026-12-16

### Changed

- The extension and the native helper no longer have to be the same release. They agree on a protocol version range, and the popup notes when the releases differ. This release needs a helper with protocol version 3; an older helper is asked to update.
- Screen and window shares always go through the helper. With protection off the share carries every application, and turning protection on during a share applies the blocks at once.
- New rules are sent to the helper before they are saved, and the popup shows `Applying rules…` until the helper confirms them.
- The setup is one file, `ShareGuard-Setup-vX.Y.Z.exe`, for x64 and ARM64 Windows. It installs the matching helper, registers only the browsers it finds, and on uninstall removes only the registrations it created. 32-bit Windows is refused.
- ShareGuard ships only through GitHub Releases. Code signing and browser store listings are not planned, and the docs no longer promise them.

### Added

- If the helper exits during a share, it is restarted and the same share continues after a short silence instead of losing its audio. The share fails closed only if the helper cannot come back within 5 seconds.
- The popup shows a one-line playback summary during a share.
- Brave, Opera, Opera GX, Vivaldi, Chromium, and Arc are registered for Native Messaging.
- On Windows 10 version 1909 and earlier, which cannot capture audio per application, the share is silent while a blocked application runs instead of failing, and the popup explains why.
- The popup notes a Remote Desktop session, a missing output device, and that Firefox does not share system audio yet. A capture that fails because no output device is active reports `NO_AUDIO_DEVICE`.
- A compatibility guide with the Windows and browser matrix.
- A new logo and icon set, generated from SVG by `scripts/generate-brand.mjs`. The toolbar icon shows whether protection is on, off, sharing, or needs attention, and the setup uses the same icon.
- A redesigned popup with light and dark themes: a status sentence, sections for playing, blocked, and other applications, search with `/`, Allowed and Blocked controls that work from the keyboard, a confirmation when rules apply, and loading and empty states.
- Mute share silences a whole share at once, from the popup or with Alt+Shift+M. The helper accepts `muteAll` in `SET_AUDIO_POLICY` and shares silence until it is cleared.
- A setup guide opens on first install and checks the helper connection live, then walks through a first test.
- A settings page with the blocked list, the shortcut, and diagnostics that can be copied without audio or application names.
- English and Brazilian Portuguese, following the browser language.
- Each application in the popup shows its own icon and a live level meter, red when the application is blocked. Protocol version 4 adds `GET_APP_ICONS`, `APP_ICONS`, `SET_LEVEL_METERS`, and `AUDIO_LEVELS`; the helper still accepts version 3, and the extension skips icons and meters with an older helper.
- Profiles, starting with Meeting, Game, and Stream, each with its own block list. They are chosen in the popup and managed on the settings page. An existing block list becomes the Meeting profile.
- Decision records in `docs/adr`, in English and Portuguese, and a Windows support table in the README that says how each row was verified.
- Reproducible releases: the helper is built with `/Brepro`, the Chromium zip is packed in a fixed order with the commit time, and the setup stamps installed files with the commit date. `scripts/check-reproducible.ps1` builds everything twice and CI fails if any file differs. Release notes list the helper hashes and the tools used.

### Fixed

- An allowed application that has an audio session but is quiet is captured before it starts to play, so its first sound is not cut.
- The helper uses less CPU while sharing, because it scans processes every 5 seconds instead of every second.

## [0.3.2] - 2026-09-30

### Fixed

- Blocking one application no longer replaces the shared mix with a separate capture of every allowed application. A single process tree stays on one exclusion, and rapid policy changes no longer stop the capture.

## [0.3.1] - 2026-09-30

### Fixed

- Continuous shared audio is no longer chopped by silence inserted when the mixer ran ahead of capture. Playback waits on a short buffer so transport jitter does not become gaps.

### Added

- Brazilian Portuguese translations of the user and contributor documentation. English remains the canonical language.

## [0.3.0] - 2026-09-30

### Added

- Per-application filtering of browser screen-share audio on Windows, without changing local playback.
- One native helper, `shareguard-native.exe`, shared by Chrome, Edge, and Firefox through Native Messaging.
- Chromium and Firefox extension builds from one TypeScript codebase.
- A per-user installer that registers the native host for Chrome, Edge, and Firefox and copies the Chromium extension to `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`.
- GitHub Release packages `ShareGuard-Setup-vX.Y.Z-x64.exe`, `ShareGuard-Chromium-vX.Y.Z.zip`, and, when Mozilla unlisted signing is configured, `ShareGuard-Firefox-vX.Y.Z.xpi`.

[Unreleased]: https://github.com/UnkoynX777/shareguard/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/UnkoynX777/shareguard/releases/tag/v0.4.0
[0.3.2]: https://github.com/UnkoynX777/shareguard/releases/tag/v0.3.2
[0.3.1]: https://github.com/UnkoynX777/shareguard/releases/tag/v0.3.1
[0.3.0]: https://github.com/UnkoynX777/shareguard/releases/tag/v0.3.0
