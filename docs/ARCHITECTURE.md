English | [Português (Brasil)](./ARCHITECTURE.pt-BR.md)

# Architecture

ShareGuard filters the audio of a browser screen share. It does not change what you hear on the computer. No application name is special-cased. Discord, Spotify, or any other executable appears because it is running.

```mermaid
flowchart TD
  apps[Windows applications]
  core[Windows Core Audio]
  helper[shareguard-native.exe]
  policy[AudioPolicyEngine]
  wire[Native Messaging]
  background[Extension background]
  page[Page hook and Web Audio]
  site[Screen-share site]

  apps --> core
  core --> helper
  helper --> policy
  policy --> helper
  helper <--> wire
  wire <--> background
  background <--> page
  page --> site
```

The page creates the protected audio track. A `MediaStreamTrack` created in the Chromium service worker, the Firefox background page, or an offscreen document cannot be added to the `MediaStream` returned by `getDisplayMedia`. PCM is the transport. The background only forwards frames.

## Native helper

`main.cpp` constructs `Application` and calls `run()`. `Application` connects the modules. It does not capture audio or enumerate processes itself.

| Module | Role |
| --- | --- |
| `ProcessCatalog` | Builds the process snapshot. It always includes background processes, so the capture plan sees a blocked application that has no window and no sound |
| `ProcessTree` | Groups a tree that shares one executable into one application |
| `ProcessIdentity` | Persistent key: lowercase executable name. The display name comes from the file version and is cached |
| `AudioSessionCatalog` | Process IDs with an active session on any active output device |
| `AudioSessionWatcher` | Follows session creation and state changes on every active output device, and device changes. A new session goes to the engine's privacy gate first, then starts a scan |
| `ProcessMonitor` | Scans at once when the watcher reports a change, and every 5 seconds as a safety net. A scan every second cost about 3.5 percent of a core. Emits a diff when something changed. Show background processes only filters the list sent to the popup |
| `AudioPolicy` | Protection on or off, and blocked identities |
| `AudioPolicyEngine` | The only place that chooses a capture strategy |
| `AudioEngine` | A control thread applies the latest policy. The mix thread wakes every 20 ms on a high-resolution timer, reads the published graph, and sends each packet through a 60 ms privacy delay line |
| `ProcessCapturePool` | Opens and closes `INCLUDE` captures per tree, without capturing a child of a tree that is already included. New captures open at once under one deadline |
| `SourceJitter` | Per-source buffer in the mixer: waits for 20 ms plus one packet, fades out when a source runs dry, trims a backlog, and absorbs clock drift by stretching or squeezing a packet by one frame |
| `AudioConverter` | Downmixes by channel mask (center at -3 dB to both sides, LFE dropped, surround channels to their side) and resamples with a windowed-sinc filter |
| `NativeMessagingHost` | stdin/stdout transport, one connection |
| `generated/ProtocolMessages` | Structs, parser, and serializer generated from `protocol/messages.json`. Checks field types, enum values, and sizes |
| `MessageDispatcher` | Routes protocol messages |

Strategies:

- `SystemLoopback` when protection is off, or when no blocked application is running. This is one process loopback capture that excludes only the helper, so it records every application on every output device and keeps working when the default device changes. Where process loopback cannot open, the helper falls back to loopback on the default output device.
- `SingleProcessExclusion` when exactly one blocked identity has one process-tree root. The call is `PROCESS_LOOPBACK_MODE_EXCLUDE_TARGET_PROCESS_TREE` with that root as `TargetProcessId`. Child processes stay inside the excluded tree. The helper does not open a capture per allowed application for this case. An identity with more than one root does not use this path.
- `AllowedProcessMix` when the block spans more than one process tree. It opens `PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE` for allowed roots that have an audio session, playing or quiet, and are not descendants of another included root. A quiet application is already captured when it starts to play. A root that contains a blocked process is left out. Several exclusions are not mixed, because each exclusion still contains the allowed audio and summing them would duplicate it. After a share has entered this strategy, one later block does not switch it back.
- `Muted` on Windows builds below 19041, which have no process loopback, when a blocked application is running. The published graph has no source, so the share carries silence. With nothing blocked running, those builds use `SystemLoopback` on the default output device. [COMPATIBILITY.md](./COMPATIBILITY.md) records why.

The extension sends a full `SET_AUDIO_POLICY` snapshot with a monotonic `revision`. The helper keeps only the latest desired policy. Older revisions are coalesced. The control thread is the only thread that opens, stops, or replaces a capture. The mix thread reads one published graph and does not rebuild because a toggle arrived. A source that is still allowed stays open. A single exclusion is opened before the previous graph is retired, so the allowed audio is not replaced by silence while that capture starts. Moving from one capture to `AllowedProcessMix` publishes silence first, because the previous capture still contains the newly blocked applications. Adding an allowed application starts that source before the graph swap. Mixing follows the timer, not the arrival of data. A source that is behind adds silence to that packet instead of delaying the others. An expected stop (policy change, strategy replacement, or the end of the share) is not an error. `Capture stopped unexpectedly.` is only for the published generation ending while the share should still be running.

The internal format is 48 kHz, stereo, float. WASAPI may deliver a different mix format. Surround mixes are folded to stereo by their channel mask, and other rates go through a windowed-sinc resampler that keeps its history between packets, so the output does not depend on packet size. Conversion to `s16le` happens when the `AudioFrame` is built.

When a blocked application creates an audio session that the published graph would capture, the engine closes the privacy gate. It silences the 60 ms of mixed audio that has not been sent yet and every packet after it, then reconciles. The gate opens when the published graph no longer captures that process, or when the process exits. Starting a blocked application during a share costs one short silence (150 to 200 ms in the harness) instead of a leak. This is why mixed audio always leaves the helper 60 ms late.

The capture thread only copies samples into a ring. It does not encode or write stdout. The mix thread emits one packet per timer tick. While a published graph has no inputs, it sends silence so the same output sequence continues. A writer thread performs Base64 and Native Messaging. The page keeps one AudioWorklet and one `MediaStreamTrack` for the share. Policy changes do not recreate them. The page plays from an AudioWorklet buffer that aims at 160 ms and follows the helper's clock with a rate correction of at most 0.1 percent, so it neither drops audio nor stalls when the two clocks differ. Chrome hands messages to the audio thread in bursts of about 150 ms, which is why the target is not lower. `SHAREGUARD_DEBUG=1` logs one native audio line every two seconds, including policy revisions, coalesced updates, and expected versus unexpected stops. The page writes the matching line with `console.debug` during a share. Without any setting, the helper also sends a `STATS` message every two seconds during a capture (strategy, sources, frame rates, queue, underruns, drops, discontinuities, timer resyncs, gate closes), and the page reports its buffer, underruns, overruns, sequence gaps, jitter, and rate correction. The background keeps the latest of each in its status, and the popup shows a one-line summary while sharing. Nothing leaves the computer.

If a capture that should enforce a block fails, the helper does not fall back to the full system mix. The extension removes the shared audio track and leaves the video.

The helper does not branch on Chrome, Edge, or Firefox. The browser only changes which Native Messaging manifest and registry key are allowed to launch it.

## Extension

Chrome and Edge load the same bundle as a Manifest V3 service worker. Firefox 140 or newer loads that bundle as a background script. Browser API access stays in `extension/src/platform/browser`. Feature checks live in `detectCapabilities.ts`. Audio decisions do not branch on the browser name.

Rules are stored in `storage.local` under `shareguardRules`: `protectionEnabled`, `blockedApplications`, `showAllProcesses`, `shareMuted`, `profiles`, and `activeProfile`. Each profile is an id, a name, and a block list; `blockedApplications` is always the list of the active profile. The key of a blocked entry is the executable identity, not the PID.

The popup watches that state. Closing the popup does not end an active share. With no share and no popup, the native connection can drop so the helper is idle.

`page/display-media-hook.ts` wraps `getDisplayMedia` in the page MAIN world. Both content scripts run at `document_start`, before any page script. The isolated content script listens first; the MAIN-world hook then creates a `MessageChannel` and hands one port to it in a synchronous event on `document`. The content script accepts one port, only during that first task, and never reads `window.postMessage`. Page scripts cannot reach the port, so they can neither send `begin-share` nor read audio frames. Accepted page messages are `begin-share`, `end-share`, `protect-failed`, and `heartbeat`. `resume-share` comes only from the content script itself.

The hook keeps the browser's own `getDisplayMedia`, `Promise.prototype.then`, and the `MediaStream` and `MediaStreamTrack` methods it uses from before page scripts run. `begin-share` is sent only for a stream that the browser's `getDisplayMedia` resolved, which means the user picked something in the browser's picker. A page that replaces `Promise.prototype.then` cannot hand the hook a stream of its own.

The content script decodes each Base64 frame into an `ArrayBuffer` and transfers it to the hook, which transfers it on to the AudioWorklet. The worklet converts the 16-bit samples itself. Base64 decoding, in the content script's isolated world, is the only per-packet work left on the page's main thread; samples are never copied or converted there.

A share ends when every protected audio track (the clones included) or every video track has ended. The hook wraps `MediaStreamTrack.prototype.stop` and `clone`, because `ended` does not fire when the site calls `stop()`. It also checks `readyState` once a second and sends `heartbeat`. The background ends a share that has sent nothing for 75 seconds, which is longer than the one-minute timer throttling of hidden tabs.

A rule change goes to the helper first. The popup shows `Applying rules…` until the helper reports that revision as settled, and only then are the rules saved. If the helper does not confirm within 8 seconds, the rules are saved anyway and the popup says so; the next handshake applies them. Stored rules are frozen objects that are replaced, never changed in place.

If the helper exits during a share, the background starts a new one at once and retries with growing pauses (100 ms up to 1 s) for at most 5 seconds. Each attempt repeats the handshake, applies the policy, and only then restarts the capture. Meanwhile the page keeps the same track and plays silence, because no frames arrive. A new helper sends its first frame about 0.2 seconds after it starts. When the budget runs out, or the helper is not installed, the share fails closed as before. If the service worker restarts, the content script connects again and sends `resume-share` with its number of shares; the background waits for the stored rules, connects to the helper, and resumes them. The content script gives up after 8 seconds and fails closed. Rules are read before any handshake or rule change, so a restarted worker never acts on defaults.

The background records the origin and tab of each share from the port's sender. The toolbar icon gets a green dot during a share, and the popup lists each site that receives filtered audio with a Stop button. Stop removes the filtered audio from that share and keeps the video.

Content scripts match `http://*/*` and `https://*/*` so the hook exists on ordinary websites. The manifests do not request `<all_urls>`.

When the stream has no audio track or the user shared a browser tab, the original stream is returned. A tab share keeps the tab's own audio, decided by the video track's `displaySurface`. A screen or window share, or a stream that reports no surface, always goes through the helper, even with protection off. With protection off the helper uses `SystemLoopback`, so the share carries every application; turning protection on during the share applies the blocks at once, without a new share. If the helper is unavailable and protection is off, the original audio is kept. ShareGuard does not invent an audio track. If the user cancels the picker, the original `getDisplayMedia` error, including `NotAllowedError`, is returned to the site. If protection is on and the helper fails, the original audio tracks are removed and the video stays.

## Protocol

`protocol/messages.json` is the only definition of the messages. `scripts/generate-protocol.mjs` writes the TypeScript types and validators in `extension/src/protocol/generated.ts` and the C++ structs in `native/src/messaging/generated/`. CI runs it with `--check` and fails when the generated files are out of date. Both sides validate every message they receive against it. The helper clips outgoing names and messages to the schema limits, so one long name cannot make the extension reject a whole snapshot.

Version 4, and the helper still accepts version 3. Each side sends the range it supports: `HELLO` carries `protocolVersion` and `minProtocolVersion`, and `HELLO_ACK` answers with the helper's range, `nativeVersion`, and `capabilities` (`processLoopback`, `deviceIndependentCapture`, `privacyGate`, `architecture`, `windowsBuild`, `remoteSession`, `outputDevice`). Any overlap works. Releases of the extension and the helper no longer need to match exactly; when they differ, the popup shows a notice. Without an overlap the helper returns `PROTOCOL_UNSUPPORTED`. A helper older than version 3 returns `PROTOCOL_VERSION_MISMATCH`, and the extension asks for the latest ShareGuard for Windows.

Messages: `GET_PROCESS_SNAPSHOT`, `PROCESS_SNAPSHOT`, `PROCESS_DIFF`, `GET_APP_ICONS`, `APP_ICONS`, `SET_LEVEL_METERS`, `AUDIO_LEVELS`, `SET_AUDIO_POLICY`, `AUDIO_POLICY_APPLIED`, `START_CAPTURE`, `CAPTURE_STARTED`, `STOP_CAPTURE`, `CAPTURE_STOPPED`, `AUDIO_FRAME`, `GET_STATUS`, `STATUS`, `STATS`, `ERROR`, `PING`, `PONG`.

A snapshot lists grouped applications: `id`, `rootPid`, `name`, `executable`, `audioActive`, `processCount`. `id` is the lowercase executable. PIDs are not saved as rules.

Version 4 adds icons and level meters, and the extension uses them only when both sides speak version 4. `GET_APP_ICONS` asks for up to 32 applications by `id`; `APP_ICONS` answers with a 32 pixel PNG in base64 for each one, or an empty string when the executable has no icon or the icon would exceed 16 KB of text. The helper extracts icons with the Windows shell and WIC and keeps them in memory; the extension keeps them in memory too and never stores them. `SET_LEVEL_METERS` turns metering on or off. While it is on, the helper reads `IAudioMeterInformation` for every audio session eight times a second and sends `AUDIO_LEVELS` when the levels change: one entry per application that is making sound, with `level` from 0 to 100 on a 60 dB scale. The extension turns metering on while the popup is open and off when it closes. Profiles live only in the extension: the helper always receives one block list, the one of the active profile.

Helper error codes: `UNSUPPORTED_WINDOWS`, `NO_AUDIO_DEVICE`, `AUDIO_INITIALIZATION_FAILED`, `PROCESS_CAPTURE_FAILED`, `PROTOCOL_UNSUPPORTED`, `CAPTURE_STOPPED_UNEXPECTEDLY`, `INVALID_MESSAGE`. `INVALID_MESSAGE` answers a message that is not a JSON object, has an unknown or missing `type`, lacks a required field, or has a field of the wrong type; the connection stays open. If the host is not registered, the popup says that ShareGuard for Windows is not installed and links to the setup. The helper process is not running, so that text comes from the extension.

`UNSUPPORTED_WINDOWS` is used when process-loopback activation fails and the Windows build is below 20348. The message is `ShareGuard requires a newer version of Windows.` The helper still attempts activation from build 19041 upward. Microsoft documents the API from build 20348. Below build 19041 the helper does not try it and plans `Muted` instead. `NO_AUDIO_DEVICE` replaces the other capture errors when no output device is active. The extension turns `processLoopback`, `remoteSession`, and `outputDevice` into popup notices.
