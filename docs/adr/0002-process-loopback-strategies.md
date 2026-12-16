English | [Português (Brasil)](./0002-process-loopback-strategies.pt-BR.md)

# 2. Capture with WASAPI process loopback and a small set of strategies

Status: Accepted

## Context

Windows can capture the audio of one process tree, or everything except one process tree, through process-loopback activation. It cannot exclude several trees in one capture. Capturing per application and mixing costs more and changes timing.

## Decision

- `AudioPolicyEngine` is the only code that chooses a strategy: `SystemLoopback` (everything but the helper) when nothing blocked runs, `SingleProcessExclusion` when one blocked tree runs, `AllowedProcessMix` (one include capture per allowed tree with an audio session) when blocks span several trees, and `Muted` where nothing else is safe.
- Identity is the lowercase executable name, never a PID, so a rule survives restarts and covers every process of that executable.
- Several exclusions are never summed, because each one still contains the allowed audio.

## Alternatives considered

- Always mix allowed applications. Rejected: more captures, more CPU, and the first sound of an application that starts later would be lost.
- A virtual audio cable. Rejected: needs a driver and changes what the user hears.

## Consequences

- Strategy changes are planned on a control thread and published as a graph; the mix thread never rebuilds on its own.
- The audio harness proves every strategy with synthetic tones for each release.
