import { describe, expect, it } from "vitest";
import { PlaybackBuffer, type PlaybackOptions } from "../src/audio/PlaybackBuffer";
import { PLAYBACK_OPTIONS } from "../src/shared/constants";

const RATE = 48000;
const QUANTUM = 128;

function buffer(): PlaybackBuffer {
  return new PlaybackBuffer({
    capacityFrames: 19200,
    targetFrames: 3840,
    trimAboveFrames: 3840 + 12000,
    maxRateDeviation: 0.001,
  });
}

function packet(frames: number, start: number): Float32Array {
  const samples = new Float32Array(frames * 2);
  for (let frame = 0; frame < frames; frame++) {
    const value = Math.sin((2 * Math.PI * 440 * (start + frame)) / RATE) * 0.5;
    samples[frame * 2] = value;
    samples[frame * 2 + 1] = value;
  }
  return samples;
}

interface Simulation {
  underruns: number;
  trimmed: number;
  minBuffered: number;
  maxBuffered: number;
  finalBuffered: number;
}

function simulate(producerScale: number, seconds: number, burst = 1, options?: PlaybackOptions): Simulation {
  const playback = options ? new PlaybackBuffer(options) : buffer();
  const left = new Float32Array(QUANTUM);
  const right = new Float32Array(QUANTUM);
  let produced = 0;
  let owed = 0;
  let consumed = 0;
  let minBuffered = Infinity;
  let maxBuffered = 0;
  const packetFrames = 960;
  while (consumed < seconds * RATE) {
    owed += QUANTUM * producerScale;
    while (owed >= packetFrames * burst) {
      for (let index = 0; index < burst; index++) {
        playback.push(packet(packetFrames, produced));
        produced += packetFrames;
      }
      owed -= packetFrames * burst;
    }
    playback.pull(left, right);
    consumed += QUANTUM;
    if (consumed > RATE * 2) {
      const buffered = playback.stats().bufferedFrames;
      minBuffered = Math.min(minBuffered, buffered);
      maxBuffered = Math.max(maxBuffered, buffered);
    }
  }
  const stats = playback.stats();
  return {
    underruns: stats.underruns,
    trimmed: stats.trimmedFrames,
    minBuffered,
    maxBuffered,
    finalBuffered: stats.bufferedFrames,
  };
}

describe("playback buffer", () => {
  it("waits for the target before playing, then fades in", () => {
    const playback = buffer();
    const left = new Float32Array(QUANTUM);
    const right = new Float32Array(QUANTUM);
    playback.push(new Float32Array(3000 * 2).fill(0.5));
    playback.pull(left, right);
    expect(left.every((sample) => sample === 0)).toBe(true);

    playback.push(new Float32Array(1000 * 2).fill(0.5));
    playback.pull(left, right);
    expect(left[0]).toBe(0);
    expect(left[100]).toBeCloseTo(0.5, 5);
  });

  it("holds a steady stream near the target without underruns", () => {
    const run = simulate(1, 120);
    expect(run.underruns).toBe(0);
    expect(run.trimmed).toBe(0);
    expect(Math.abs(run.finalBuffered - 3840)).toBeLessThan(1500);
  });

  it("absorbs a sender clock 500 ppm fast without dropping audio", () => {
    const run = simulate(1.0005, 600);
    expect(run.trimmed).toBe(0);
    expect(run.underruns).toBe(0);
    expect(run.maxBuffered).toBeLessThan(3840 * 2);
  });

  it("absorbs a sender clock 500 ppm slow without underruns", () => {
    const run = simulate(0.9995, 600);
    expect(run.underruns).toBe(0);
    expect(run.minBuffered).toBeGreaterThan(960);
  });

  it("rides through packets that arrive three at a time", () => {
    const run = simulate(1, 60, 3);
    expect(run.underruns).toBe(0);
  });

  it("rides through the 150 ms delivery bursts Chrome produces with the shipped settings", () => {
    const run = simulate(1, 120, 7, PLAYBACK_OPTIONS);
    expect(run.underruns).toBe(0);
    expect(run.trimmed).toBe(0);
    expect(run.minBuffered).toBeGreaterThan(1920);
  });

  it("never shifts the playback rate by more than the configured limit", () => {
    const playback = buffer();
    const left = new Float32Array(QUANTUM);
    const right = new Float32Array(QUANTUM);
    playback.push(new Float32Array(13000 * 2));
    for (let index = 0; index < 400; index++) playback.pull(left, right);
    expect(Math.abs(playback.stats().rate - 1)).toBeLessThanOrEqual(0.001 + 1e-12);
  });

  it("trims a large backlog back to the target", () => {
    const playback = buffer();
    playback.push(new Float32Array(18000 * 2));
    expect(playback.stats().bufferedFrames).toBe(3840);
    expect(playback.stats().trimmedFrames).toBe(18000 - 3840);
  });
});
