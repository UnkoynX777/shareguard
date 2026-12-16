English | [Português (Brasil)](./0004-private-page-channel.pt-BR.md)

# 4. A private page channel and shares bound to the browser's picker

Status: Accepted

## Context

The hook that replaces the shared audio runs in the page's main world, next to the site's own scripts. Through `window.postMessage`, any script on the page could have started a share or read audio frames.

## Decision

- Both content scripts run at `document_start`. The MAIN-world hook creates a `MessageChannel` and hands one port to the isolated content script in a synchronous event before any page script runs. The content script accepts one port, only during that first task, and never reads `window.postMessage`.
- The hook keeps the browser's own `getDisplayMedia`, `Promise.prototype.then`, and the stream and track methods it needs from before page scripts run. `begin-share` is sent only for a stream that the browser's picker resolved.
- A tab share keeps the tab's own audio, decided by the video track's `displaySurface`. Screen and window shares always go through the helper.

## Alternatives considered

- `window.postMessage` with an origin check. Rejected: every script of that origin passes the check.
- Build the protected track in the background. Rejected: a track created there cannot join the page's `MediaStream`.

## Consequences

- Page scripts can neither start a share nor read audio. Tests cover a page that tries `begin-share` without a picker.
- PCM is decoded in the isolated world and transferred to the AudioWorklet without copies on the page's main thread.
