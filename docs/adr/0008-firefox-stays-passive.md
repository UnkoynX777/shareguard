English | [Português (Brasil)](./0008-firefox-stays-passive.pt-BR.md)

# 8. Firefox stays passive until it shares system audio

Status: Accepted

## Context

Firefox returns no audio track from `getDisplayMedia` for screens and windows (verified on Firefox 162). There is nothing for ShareGuard to filter.

## Decision

- The Firefox build loads, connects to the helper, and keeps rules in sync, but leaves shares untouched. The popup says that Firefox does not share system audio yet.
- The hook acts on its own once Firefox returns an audio track, with no new release needed for detection.

## Alternatives considered

- Add an audio track in Firefox. Rejected: ShareGuard never invents a track the site did not receive.
- Drop Firefox. Rejected: keeping the build working costs little and is ready for the day Firefox adds audio.

## Consequences

- Firefox is listed as supported for setup and rules, with no audio to filter.
