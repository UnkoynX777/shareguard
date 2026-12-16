English | [Português (Brasil)](./0001-fail-closed.pt-BR.md)

# 1. Fail closed when protection cannot be enforced

Status: Accepted

## Context

ShareGuard exists so that viewers never hear a blocked application. Capture can fail in many ways: the helper is not installed or exits, a process-loopback capture cannot open, the output device disappears, the protocol does not match. Every failure needs one predictable answer.

## Decision

- When protection is on and ShareGuard cannot enforce the block list, the shared audio track is removed and the video stays. Playback on the computer is never touched.
- The helper never falls back to the full system mix while a block should apply. A failed exclusion is an error, not a reason to capture everything.
- With protection off and no helper, the original audio is kept, because nothing is promised in that state.
- ShareGuard never adds an audio track that the site did not ask for, and a cancelled picker returns the browser's own error.

## Alternatives considered

- Keep the original audio and warn. Rejected: one leaked second of a private call is the failure the product must prevent.
- Stop the whole share. Rejected: it punishes the user for a problem that only affects audio.

## Consequences

- Some failures produce a silent share. The popup and a notification say why, in plain words.
- Recovery is tried before failing: a helper that exits mid-share is restarted for up to 5 seconds while the page plays silence on the same track.
