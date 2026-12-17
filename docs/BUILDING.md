English | [Português (Brasil)](./BUILDING.pt-BR.md)

# Building

Commands below are run from the repository root unless a step says otherwise.

## Requirements

- Windows 10 or 11, 64-bit
- Visual Studio 2022 or newer with the Desktop development with C++ workload, the Windows SDK, and the ARM64 build tools for ARM64 builds
- CMake 3.25 or newer. The Visual Studio CMake is enough when it is installed with that workload
- vcpkg. Set `VCPKG_ROOT`, or use the copy that ships with Visual Studio
- Node.js 22 or newer
- Inno Setup 6.7, only for the installer

`native/CMakeLists.txt` stops the configure step when the compiler is not MSVC.

## Version check

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check-version.ps1
```

This prints the shared version, currently `0.4.0`, or fails when these disagree with `VERSION`:

- `VERSION`
- `extension/manifests/manifest.base.json`
- `extension/package.json`
- `native/CMakeLists.txt`
- `native/src/messaging/Protocol.hpp`
- `installer/shareguard.iss`

Change `VERSION`, then run `scripts/apply-version.ps1`. Do not edit the other five by hand.

## Native helper

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-native.ps1
```

The script finds Visual Studio with `vswhere`, loads the developer environment, and builds a preset from `native/CMakePresets.json`. vcpkg installs the test dependencies from `native/vcpkg.json`.

| Command | Output |
| --- | --- |
| `build-native.ps1` | `native\build\x64\Release\shareguard-native.exe` |
| `build-native.ps1 -Test` | Same build, then the unit tests |
| `build-native.ps1 -Preset x64-asan -Test` | Debug build with AddressSanitizer, then the unit tests |
| `build-native.ps1 -Preset arm64` | `native\build\arm64\Release\shareguard-native.exe` |
| `build-native.ps1 -Preset arm64 -Test` | Same ARM64 build, then the unit tests, on an ARM64 computer only |

Without the script, from a developer prompt in `native`:

```text
cmake --preset x64
cmake --build --preset x64-release
ctest --preset x64-release
```

The unit tests live in `native/tests` and use doctest.

A capture that does not use a browser:

```powershell
.\native\build\x64\Release\shareguard-native.exe --capture-wav .\filtered.wav --seconds 5 --block App.exe --debug
```

`--block` repeats. `--seconds` is clamped to 1..30. The WAV is 48 kHz stereo PCM. Debug logs go to stderr and, when debug is on, to `%LOCALAPPDATA%\ShareGuard\shareguard.log`. Audio samples are not written to the log. `SHAREGUARD_DEBUG` also turns debug logging on.

A report of what this computer supports:

```powershell
.\native\build\x64\Release\shareguard-native.exe --probe
```

It prints one JSON object: the Windows build and architecture, each active output device with its mix format and audio sessions, and a short test of three captures (the system mix, process loopback excluding the helper itself, and process loopback including only the helper). Each capture reports its frame rate and peak level. No audio is saved.

### Audio harness

`scripts/audio-harness.ps1` measures whether a blocked application reaches the captured audio. It copies the helper under three names and uses them as test applications, each playing a quiet tone: 500 Hz and 2600 Hz are allowed, 1200 Hz is blocked. It records the filtered output with `--capture-wav`, then `scripts/analyze-wav.mjs` reports, every 20 ms, which tones are present.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario steady
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario late-start
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario mix
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario device
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario resume
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario legacy
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario mute
```

| Scenario | What it does |
| --- | --- |
| `steady` | All three tones play before the capture starts |
| `late-start` | The blocked tone starts two seconds into the capture. One silence of up to 300 ms is allowed while the privacy gate closes and the exclusion starts |
| `mix` | Adds a second blocked tone at 900 Hz, so two process trees are blocked and the helper mixes each allowed application separately |
| `device` | The blocked tone stays silent and the 2600 Hz tone plays on an output that is not the default, so the capture must record every device |
| `resume` | Like `mix`, but the 2600 Hz application opens its audio session at once and starts to play two seconds later |
| `legacy` | Simulates Windows 10 version 1909 and earlier, which cannot capture per application. A blocked tone is running, so the share must be silent |
| `mute` | The capture is asked to mute everything, as Mute share does, so none of the tones may be heard |

The tones play on the default output device, so you hear them. Pause other audio first. The analyzer compares each blocked tone with two unused frequencies (1700 Hz and 3500 Hz), so a short burst of other sound is not reported as a leak. The report lists, per tone, when it was present, its level, and dropouts. The exit code is 0 only when no blocked tone leaked, no allowed tone is missing, and there were no dropouts.

## Extension

```powershell
cd extension
npm ci
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run lint:firefox
```

`npm run build` writes:

- `extension/dist/chromium`
- `extension/dist/firefox`

The build fails if the Chromium manifest key does not produce extension ID `bdkcdhphggeglifemnakdlcfbhcoempk`, or if the Firefox ID is not `shareguard@shareguard.local`. Those IDs are what the native host allows.

The user Chromium zip is separate:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\package-release.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\validate-packages.ps1
```

That writes `release/ShareGuard-Chromium-v0.4.0.zip`. Inside it, `ShareGuard-Chromium/manifest.json` is the extension root. `extension/dist/firefox` stays the unsigned development build. It is not named `ShareGuard-Firefox-vX.Y.Z.xpi`.

Also available: `npm run build:chromium`, `npm run build:firefox`, `npm run dev:chromium`, and `npm run dev:firefox`.

`npm test` runs the Vitest suites in `extension/test`. They do not open a browser.

`npm run lint` runs ESLint. `npm run format:check` checks Prettier formatting, and `npm run format` applies it. The native code uses `clang-format` with the repository `.clang-format`.

`npm run lint:firefox` runs `web-ext lint` on `extension/dist/firefox`.

## Installer

Build the extension and both native helpers first, `build-native.ps1` and `build-native.ps1 -Preset arm64`. The setup carries both and installs the one that matches Windows. It also copies `extension/dist/chromium`. Then, with Inno Setup 6 installed:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\compile-installer.ps1
```

The result is `installer\Output\ShareGuard-Setup-v0.4.0.exe`. The version in the file name comes from `AppVersion` in `installer/shareguard.iss`. `scripts\compile-installer.ps1` calls `scripts\install-inno-setup.ps1`, which installs the pinned Inno Setup version after checking its SHA-256 when it is missing.

CI runs `scripts\test-installer.ps1` on each runner. It installs the setup silently, checks the helper architecture, the manifests, the registry keys for the browsers it finds, and a `HELLO` answer from the installed helper, then uninstalls and checks that nothing of ShareGuard is left. It changes the current user's registration, so it refuses to run outside CI.

## Reproducible builds

Two builds of the same commit with the same tools produce the same files, byte for byte:

- The helper is compiled and linked with `/Brepro`, so the executable carries no build time.
- `scripts/pack-zip.mjs` writes the Chromium zip with entries in a fixed order, stored without compression, and dated with the commit time. `scripts/source-date.ps1` reads that time from Git, or from `SOURCE_DATE_EPOCH` when it is set.
- `scripts/compile-installer.ps1` passes the commit date to the setup, which stamps every installed file with it instead of the time the files were built.

`scripts/check-reproducible.ps1` builds the extension twice, packs the zip twice, builds each helper a second time in a separate folder, and compiles the setup twice with fresh file times in between. It fails if any file differs. CI runs it on Windows Server 2025 for x64 and ARM64.

```powershell
powershell -ExecutionPolicy Bypass -Command "& .\scripts\check-reproducible.ps1 -Presets x64,arm64"
```

To check a published release, check out its tag and build it with the tools its notes list: the MSVC version, Node, and Inno Setup 6.7.3. Then compare `SHA256SUMS.txt` with your setup and zip, and the helper hashes in the notes with `native\build\x64\Release\shareguard-native.exe` and the ARM64 one. A different MSVC version produces a different helper. The signed Firefox package cannot be rebuilt, because Mozilla's signature is part of the file.

## Release build

The release workflow, on a tag such as `v0.4.0`, checks the version, builds the extension, packages the Chromium zip, validates IDs, signs Firefox when `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` are set, builds the native helper, then compiles the setup. A tag such as `v0.4.0-beta.1` is published as a pre-release and still has to match `VERSION` `0.4.0`.

Published names:

- `ShareGuard-Setup-v0.4.0.exe`
- `ShareGuard-Chromium-v0.4.0.zip`
- `ShareGuard-Firefox-v0.4.0.xpi` only when Mozilla signing succeeded
- `SHA256SUMS.txt`

The release notes also list the SHA-256 of both helpers inside the setup and the tools used, so the build can be repeated.

If the signing secrets are absent, the workflow still publishes the setup and the Chromium zip, and the release notes say the Firefox user package is unavailable. If signing is attempted and fails, the release is not created. An unsigned file is never uploaded as `ShareGuard-Firefox-vX.Y.Z.xpi`.
