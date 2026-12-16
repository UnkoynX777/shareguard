import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { PLAYBACK_OPTIONS } from "../src/shared/constants";
import { workletSource } from "../src/worklet/shareguard-audio-worklet";

interface Processor {
  port: { onmessage: ((event: { data: unknown }) => void) | null; postMessage(message: unknown): void };
  process(inputs: unknown[], outputs: Float32Array[][]): boolean;
}

function loadProcessor(): Processor {
  let registered: (new () => Processor) | null = null;
  class AudioWorkletProcessor {
    port = { onmessage: null, postMessage: () => undefined };
  }
  const register = (_name: string, processor: new () => Processor) => {
    registered = processor;
  };
  runInNewContext(workletSource, {
    AudioWorkletProcessor,
    registerProcessor: register,
    Float32Array,
    ArrayBuffer,
    DataView,
    Math,
    JSON,
  });
  if (!registered) throw new Error("The worklet did not register a processor.");
  return new (registered as new () => Processor)();
}

describe("worklet source", () => {
  it("registers a processor that plays pushed audio after the target is buffered", () => {
    const processor = loadProcessor();
    processor.port.onmessage?.({ data: new Float32Array((PLAYBACK_OPTIONS.targetFrames + 200) * 2).fill(0.25) });
    const left = new Float32Array(128);
    const right = new Float32Array(128);

    expect(processor.process([], [[left, right]])).toBe(true);

    expect(left[127]).toBeCloseTo(0.25, 5);
    expect(right[127]).toBeCloseTo(0.25, 5);
  });

  it("decodes raw s16 packets inside the worklet", () => {
    const processor = loadProcessor();
    const frames = PLAYBACK_OPTIONS.targetFrames + 200;
    const pcm = new ArrayBuffer(frames * 4);
    const view = new DataView(pcm);
    for (let index = 0; index < frames * 2; index++) view.setInt16(index * 2, -16384, true);
    processor.port.onmessage?.({ data: pcm });
    const left = new Float32Array(128);
    const right = new Float32Array(128);

    processor.process([], [[left, right]]);

    expect(left[127]).toBeCloseTo(-0.5, 5);
    expect(right[127]).toBeCloseTo(-0.5, 5);
  });
});
