English | [Português (Brasil)](./0005-generated-protocol-with-version-ranges.pt-BR.md)

# 5. One protocol schema, generated code, and version ranges

Status: Accepted

## Context

The extension and the helper had hand-written message code on both sides, and every release had to match exactly. Users update the extension and the helper at different times.

## Decision

- `protocol/messages.json` is the only definition. `scripts/generate-protocol.mjs` writes the TypeScript validators and the C++ structs, parser, and serializer. CI fails when the generated files are stale.
- `HELLO` and `HELLO_ACK` carry a range (`protocolVersion`, `minProtocolVersion`). Any overlap works. New messages raise `protocolVersion`, and each side uses them only when the negotiated version allows.
- The helper clips strings and arrays to the schema limits before sending, so one long name cannot make the extension reject a whole message.

## Alternatives considered

- Require identical releases. Rejected: it broke every user who updated only one part.
- A general schema language such as Protocol Buffers. Rejected: a dependency and a build step for a small JSON protocol.

## Consequences

- Version 4 added icons and level meters while the helper still accepts version 3.
- Both sides validate every message they receive; an invalid message gets `INVALID_MESSAGE` and the connection stays open.
