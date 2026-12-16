English | [Português (Brasil)](./0007-silenced-mode-on-old-windows.pt-BR.md)

# 7. Silence the share on Windows builds without process loopback

Status: Accepted

## Context

Windows 10 version 1909 and earlier (builds below 19041) cannot capture audio per application. The setup still installs there.

## Decision

- On those builds the helper captures the default output device only while nothing on the block list runs. While a blocked application runs, it plans `Muted` and the share carries silence until that application exits.
- The helper reports `processLoopback: false` and the popup explains the mode in one sentence.
- `SHAREGUARD_SIMULATE_LEGACY_WINDOWS=1` forces the mode on newer Windows, and the `legacy` harness scenario proves it.

## Alternatives considered

- Refuse to install. Rejected: users on those builds could still share safely, just with less audio.
- Share all audio with a warning. Rejected by the fail-closed rule.

## Consequences

- A blocked application that starts during a share is silenced once the helper notices the process, so its first moments can reach the share. The compatibility guide says so.
