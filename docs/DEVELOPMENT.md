English | [Português (Brasil)](./DEVELOPMENT.pt-BR.md)

# Development

Build the helper and the extension first. See [BUILDING.md](./BUILDING.md).

## Layout

```text
native/src          helper: audio engine and capture, processes, messaging, Win32 helpers
native/tests        doctest unit tests
extension/src       background, page hook, content relay, popup, setup guide and settings, UI kit, shared code
extension/test      Vitest tests, with a fake browser and a fake helper
extension/manifests manifest.base.json plus Chromium and Firefox overrides
extension/scripts   esbuild and manifest merge
protocol            messages.json, the single protocol definition
brand               SVG sources of every icon
installer           Inno Setup script
scripts             builds, code generation, audio harness, version and docs checks, packaging, dev host registration
docs/adr            decision records
```

`extension/src/protocol/generated.ts` and `native/src/messaging/generated` come from `node scripts/generate-protocol.mjs`, and every PNG and `installer/shareguard.ico` from `node scripts/generate-brand.mjs`. Change the sources and run the script; never edit the output. The reasons behind the larger choices are in the [decision records](./adr/README.md).

`extension/src/platform/browser` is the browser boundary. Chrome and Edge use `ChromiumAdapter`. Firefox uses `FirefoxAdapter`. There is no separate Edge adapter.

The Chromium manifest contains a public extension key. That key pins the unpacked extension ID to `bdkcdhphggeglifemnakdlcfbhcoempk`. It is not a private credential. Do not replace it unless you also change the native host `allowed_origins`.

## Native Messaging on a dev machine

The installer points the registry at `%LOCALAPPDATA%\ShareGuard\shareguard-native.exe`. For a helper you just built:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-native-host.ps1
```

That writes two JSON manifests under `%LOCALAPPDATA%\ShareGuard` and points the browsers it finds at `native\build\x64\Release\shareguard-native.exe`, or the ARM64 build on ARM64 Windows. `-AllBrowsers` registers every supported browser. The browser table is in `scripts\browser-hosts.ps1`; keep it in step with the `[Code]` section of `installer\shareguard.iss`. Running the installer again points those same registry keys back at the copy under `%LOCALAPPDATA%\ShareGuard`. Use one of the two, then restart the browsers.

To remove the dev registration:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-native-host.ps1
```

That removes the registry keys of every supported browser, the JSON manifests, and `%LOCALAPPDATA%\ShareGuard\shareguard-native.exe`. It does not delete `native\build\x64\Release\shareguard-native.exe`.

## Load the extension

Chrome and Edge, for development: open `chrome://extensions` or `edge://extensions`, enable Developer mode, and load `extension/dist/chromium`.

The user install loads `%LOCALAPPDATA%\ShareGuard\Extension\Chromium` instead. Do not point a browser at `extension/dist` and at the installed folder at the same time unless you mean to test both.

Firefox, for development: `npm run firefox` builds the Firefox package and runs `web-ext`. Or load `extension/dist/firefox/manifest.json` from `about:debugging` as a temporary add-on. Firefox drops that add-on on exit. That path is not the user install. Users install `ShareGuard-Firefox-vX.Y.Z.xpi` from a GitHub Release after Mozilla has signed it.

`npm run dev:chromium` and `npm run dev:firefox` rebuild while you edit. Reload the extension in the browser after a rebuild. Restart the browser after you replace the native executable.

## Logging

Pass `--debug` to the helper, or set `SHAREGUARD_DEBUG`. Logs go to stderr and to `%LOCALAPPDATA%\ShareGuard\shareguard.log`. The file is capped at about 1 MB. PCM is not logged. While audio is running, one `audio capture=...` line is written every two seconds. `waits` counts how often the mixer paused for a full 20 ms block. That pause is normal. `drops` and a rising `discontinuities` count are not. The same line includes `revision`, `coalesced`, `incremental`, `rebuilds`, `expectedStops`, and `unexpected`. A policy toggle should move `revision` and may increase `coalesced` or `incremental`. It should leave `unexpected` at 0. The page prints the browser side with `console.debug` during a share.

To record the native mix before Native Messaging:

```text
shareguard-native.exe --debug --capture-wav filtered.wav --seconds 10
shareguard-native.exe --debug --tone --capture-wav filtered.wav --seconds 10
```

`--tone` plays a 440 Hz sine from a separate process into the default render endpoint while the helper records loopback. `--block App.exe` still applies. Neither flag is used by the installed host.

The popup shows helper errors in a banner under the status line. Settings has a Diagnostics section with the extension and helper versions, Windows build, architecture, per-application capture, remote session, output device, capture strategy, and number of blocked applications, ready to copy into an issue.

## What not to add

Do not special-case a website hostname. The hook is `getDisplayMedia`. Do not add a second native executable per browser. Do not send audio to a server. This repository has no `.env` file.
