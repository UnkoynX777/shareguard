English | [Português (Brasil)](./0011-profiles-in-the-extension.pt-BR.md)

# 11. Profiles live in the extension, per-site rules are left out

Status: Accepted

## Context

People block different applications for a meeting, a game stream, or a class. The helper should stay simple and receive one list.

## Decision

- A profile is a name and a block list. Rules keep `profiles` and `activeProfile`; `blockedApplications` is always the active profile's list, so the helper and the policy code are unchanged.
- Choosing a profile applies its list at once, also during a share. Up to 8 profiles. An existing list becomes the Meeting profile.
- Per-site rules are not implemented. They would add a second source of truth to the policy and make it harder to tell what a share carries.

## Alternatives considered

- Send every profile to the helper. Rejected: the helper only needs the list in force.

## Consequences

- Profiles stay in `storage.local` with the rest of the rules and never leave the computer.
