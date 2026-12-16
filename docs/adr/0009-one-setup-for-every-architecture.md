English | [Português (Brasil)](./0009-one-setup-for-every-architecture.pt-BR.md)

# 9. One setup for x64 and ARM64 that registers only found browsers

Status: Accepted

## Context

Separate setups per architecture confused users, and registering every browser wrote registry keys for programs that were not installed.

## Decision

- `ShareGuard-Setup-vX.Y.Z.exe` carries the x64 and ARM64 helpers and installs the one that matches Windows. 32-bit Windows is refused.
- It registers Native Messaging only for the Chromium browsers and Firefox it finds, or for all of them when the user ticks the option. Uninstall removes only keys that point at its own manifests.
- CI compiles the setup with a pinned Inno Setup and installs and removes it on Windows Server 2022, 2025, and Windows 11 ARM64.

## Alternatives considered

- MSIX packaging. Rejected for now: Native Messaging hosts need registry keys and a stable path outside the package.

## Consequences

- The setup is larger because it carries two helpers. One download fits every supported PC.
