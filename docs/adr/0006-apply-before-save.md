English | [Português (Brasil)](./0006-apply-before-save.pt-BR.md)

# 6. Apply rules in the helper before saving them

Status: Accepted

## Context

Rules were saved first and sent later. If the helper was slow or busy, the popup claimed a block that the share did not have yet.

## Decision

- Every change sends a full `SET_AUDIO_POLICY` snapshot with a monotonic revision. The helper keeps only the latest one.
- The popup shows Applying until `AUDIO_POLICY_APPLIED` reports that revision as settled, and only then are the rules saved.
- If the helper does not confirm within 8 seconds, the rules are saved anyway, the popup says so, and the next handshake applies them.
- A restarted service worker reads the stored rules before any handshake, so it never acts on defaults.

## Alternatives considered

- Save first and trust the helper. Rejected: the screen would show a protection that is not in place.

## Consequences

- A change that the helper confirms is shown as Rules applied; a change it does not confirm is never shown as applied.
