English | [Português (Brasil)](./0010-mute-as-policy.pt-BR.md)

# 10. Mute the share as part of the policy

Status: Accepted

## Context

Users need one control that silences a share at once, for example when a private call rings. Muting only in the page would still stream audio to the page.

## Decision

- `SET_AUDIO_POLICY` carries an optional `muteAll`. The policy engine plans `Muted` before anything else, so the helper captures nothing.
- The popup button and the Alt+Shift+M command toggle it. The toolbar shows a MUTE badge, and the mute ends with the share.
- The `mute` harness scenario proves that no tone reaches the capture.

## Alternatives considered

- Mute the AudioWorklet in the page. Rejected: the audio would still leave the helper and reach the page.

## Consequences

- Mute follows the same apply-before-save path as any rule change.
