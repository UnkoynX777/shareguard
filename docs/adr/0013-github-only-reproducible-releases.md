English | [Português (Brasil)](./0013-github-only-reproducible-releases.pt-BR.md)

# 13. Ship only through GitHub, unsigned, with reproducible builds

Status: Accepted

## Context

ShareGuard has a native helper and a browser extension that must match each other. Browser stores review the extension but not the helper, and a store listing would add a second release channel to keep in step with the setup. Code signing needs a paid certificate or a sponsor, renewals, and a signing step that the project does not want to depend on. People who run an unsigned setup need another way to trust it.

## Decision

- Releases are published only on GitHub Releases: the setup, the Chromium zip, and, when Mozilla signs it, the Firefox package. There is no store listing and no code signing.
- Every release can be rebuilt byte for byte from its tag. The helper is built with `/Brepro`, the zip is packed in a fixed order with the commit time, and the setup stamps installed files with the commit date.
- CI builds the same commit twice and fails if any file differs. The release notes list the hashes of both helpers and the tools used.

## Alternatives considered

- Chrome Web Store, Edge Add-ons, and a listed Firefox add-on. Rejected: the helper still needs the setup, so a store only moves part of the install, and two channels can drift apart.
- Code signing through a certificate or a sponsored program. Rejected: an outside dependency for every release, while a reproducible build lets anyone check that a file came from the public source.

## Consequences

- Windows SmartScreen may warn before the setup runs, and Chromium browsers load the extension in Developer mode. The installation guide walks through both.
- Firefox still needs Mozilla's signature to install anything, so its package is signed for self-distribution without a listing. That file is the one release file that cannot be rebuilt.
- A different MSVC version builds a different helper, so the release notes name the compiler.
