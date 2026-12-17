English | [Português (Brasil)](./0012-generated-brand-assets.pt-BR.md)

# 12. Generate every icon from two SVG files

Status: Accepted

## Context

Hand-exported PNGs drift from each other and from the setup icon, and small sizes need a simpler drawing to stay legible.

## Decision

- `brand/icon.svg` and `brand/icon-small.svg` are the sources. `scripts/generate-brand.mjs` renders the extension icons, the toolbar state icons, and `installer/shareguard.ico` with a pinned renderer.
- CI runs the script with `--check` and fails when a generated file differs from the sources.

## Alternatives considered

- Commit only the SVG and render at build time. Rejected: the installer and the extension packages need fixed files, and reviewers should see the icons in the repository.

## Consequences

- Changing the logo is one SVG edit and one command.
