English | [Português (Brasil)](./0003-clocked-engine-and-privacy-gate.pt-BR.md)

# 3. A clocked mixer with a 60 ms privacy delay

Status: Accepted

## Context

Mixing on data arrival made the share stutter when one source fell behind, and a blocked application that started during a share could be heard until the next scan excluded it.

## Decision

- The mix thread runs on a 20 ms high-resolution timer. Each source has its own jitter buffer that waits, fades, trims, and absorbs clock drift by one frame per packet.
- Mixed audio passes a 60 ms delay line. When a blocked application creates an audio session that the current graph would capture, the privacy gate silences the unsent 60 ms and every packet after it until the graph no longer captures that process.
- The page plays from an AudioWorklet buffer aimed at 160 ms and follows the helper's clock with at most 0.1 percent rate correction.

## Alternatives considered

- Lower latency without the delay line. Rejected: it would leak the first sound of a blocked application.
- Scan processes every second instead of watching sessions. Rejected: still too slow to stop a leak, and it cost about 3.5 percent of a core.

## Consequences

- Audio leaves the helper 60 ms late and a blocked application that starts mid-share costs one short silence (150 to 200 ms in the harness) instead of a leak.
- Statistics (`STATS`) are always on, so stutter can be diagnosed without a debug build.
