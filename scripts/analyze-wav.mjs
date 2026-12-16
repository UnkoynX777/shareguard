import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const HOP_MS = 20;
const WINDOW_MS = 40;
const PRESENT_DBFS = -60;
const DROPOUT_DB = 12;
const NOISE_MARGIN_DB = 12;

function usage() {
  return "Usage: node scripts/analyze-wav.mjs <file.wav> --expect 500,2600 --forbid 1200 --control 1700,3500 [--switch-gap-ms 200]";
}

function frequencies(value) {
  if (!value) return [];
  return value.split(",").map((item) => {
    const frequency = Number(item);
    if (!Number.isFinite(frequency) || frequency <= 0) throw new Error(`Invalid frequency: ${item}`);
    return frequency;
  });
}

function readPcm16(path) {
  const bytes = readFileSync(path);
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`${path} is not a WAV file.`);
  }
  let offset = 12;
  let format = null;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      format = {
        tag: bytes.readUInt16LE(body),
        channels: bytes.readUInt16LE(body + 2),
        sampleRate: bytes.readUInt32LE(body + 4),
        bitsPerSample: bytes.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      if (!format || format.tag !== 1 || format.bitsPerSample !== 16) {
        throw new Error("Only 16-bit PCM WAV files are supported.");
      }
      const frames = Math.floor(Math.min(size, bytes.length - body) / (2 * format.channels));
      const mono = new Float32Array(frames);
      for (let frame = 0; frame < frames; frame++) {
        let sum = 0;
        for (let channel = 0; channel < format.channels; channel++) {
          sum += bytes.readInt16LE(body + (frame * format.channels + channel) * 2) / 32768;
        }
        mono[frame] = sum / format.channels;
      }
      return { sampleRate: format.sampleRate, samples: mono };
    }
    offset = body + size + (size % 2);
  }
  throw new Error("The WAV file has no data chunk.");
}

function blackmanHarris(length) {
  const window = new Float32Array(length);
  for (let index = 0; index < length; index++) {
    const phase = (2 * Math.PI * index) / (length - 1);
    window[index] = 0.35875 - 0.48829 * Math.cos(phase) + 0.14128 * Math.cos(2 * phase) - 0.01168 * Math.cos(3 * phase);
  }
  return window;
}

function goertzelAmplitude(samples, start, window, frequency, sampleRate) {
  const coefficient = 2 * Math.cos((2 * Math.PI * frequency) / sampleRate);
  let previous = 0;
  let beforePrevious = 0;
  let gain = 0;
  for (let offset = 0; offset < window.length; offset++) {
    gain += window[offset];
    const current = samples[start + offset] * window[offset] + coefficient * previous - beforePrevious;
    beforePrevious = previous;
    previous = current;
  }
  const power = previous * previous + beforePrevious * beforePrevious - coefficient * previous * beforePrevious;
  return (2 * Math.sqrt(Math.max(power, 0))) / gain;
}

function decibels(amplitude) {
  return amplitude > 0 ? 20 * Math.log10(amplitude) : -Infinity;
}

function median(values) {
  if (values.length === 0) return -Infinity;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)];
}

function round(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
}

function toneLevels(samples, sampleRate, frequency) {
  const window = blackmanHarris(Math.round((sampleRate * WINDOW_MS) / 1000));
  const hopFrames = Math.round((sampleRate * HOP_MS) / 1000);
  const levels = [];
  for (let start = 0; start + window.length <= samples.length; start += hopFrames) {
    levels.push(decibels(goertzelAmplitude(samples, start, window, frequency, sampleRate)));
  }
  return levels;
}

function indexesWhere(levels, predicate) {
  return levels.map((level, index) => (predicate(level, index) ? index : -1)).filter((index) => index >= 0);
}

function span(indexes) {
  return {
    ms: indexes.length * HOP_MS,
    firstMs: indexes.length > 0 ? indexes[0] * HOP_MS : null,
    lastMs: indexes.length > 0 ? indexes[indexes.length - 1] * HOP_MS : null,
  };
}

function expectedTone(frequency, levels, switchGapMs) {
  const present = indexesWhere(levels, (level) => level > PRESENT_DBFS);
  const typical = median(present.map((index) => levels[index]));
  const gaps = [];
  if (present.length > 0) {
    let run = 0;
    for (let index = present[0]; index <= present[present.length - 1] + 1; index++) {
      if (index <= present[present.length - 1] && levels[index] < typical - DROPOUT_DB) {
        run++;
      } else if (run > 0) {
        gaps.push(run);
        run = 0;
      }
    }
  }
  const longest = Math.max(0, ...gaps);
  const tolerated = longest > 0 && longest * HOP_MS <= switchGapMs ? longest : 0;
  const total = gaps.reduce((sum, run) => sum + run, 0);
  return {
    frequency,
    present: span(present),
    typicalDbfs: round(typical),
    dropouts: total - tolerated,
    switchGapMs: tolerated * HOP_MS,
  };
}

function forbiddenTone(frequency, levels, noiseFloor) {
  const leaking = indexesWhere(
    levels,
    (level, index) => level > PRESENT_DBFS && level > noiseFloor[index] + NOISE_MARGIN_DB,
  );
  return {
    frequency,
    leak: span(leaking),
    peakLeakDbfs: round(Math.max(-Infinity, ...leaking.map((index) => levels[index]))),
  };
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    expect: { type: "string" },
    forbid: { type: "string" },
    control: { type: "string" },
    "switch-gap-ms": { type: "string" },
  },
});
if (positionals.length !== 1) {
  console.error(usage());
  process.exit(2);
}

const { sampleRate, samples } = readPcm16(positionals[0]);
const levelsOf = (frequency) => toneLevels(samples, sampleRate, frequency);
const controlLevels = frequencies(values.control).map(levelsOf);
const windowCount = levelsOf(1000).length;
const noiseFloor = Array.from({ length: windowCount }, (_, index) =>
  Math.max(-Infinity, ...controlLevels.map((levels) => levels[index])),
);
const switchGapMs = Number(values["switch-gap-ms"] ?? 0);
if (!Number.isFinite(switchGapMs) || switchGapMs < 0) throw new Error("Invalid --switch-gap-ms value.");
const expected = frequencies(values.expect).map((frequency) =>
  expectedTone(frequency, levelsOf(frequency), switchGapMs),
);
const forbidden = frequencies(values.forbid).map((frequency) =>
  forbiddenTone(frequency, levelsOf(frequency), noiseFloor),
);
const missing = expected.filter((tone) => tone.present.ms === 0).map((tone) => tone.frequency);
const leaked = forbidden.filter((tone) => tone.leak.ms > 0).map((tone) => tone.frequency);
const dropouts = expected.reduce((total, tone) => total + tone.dropouts, 0);
const noisyWindows = noiseFloor.filter((level) => level > PRESENT_DBFS).length;

const report = {
  file: positionals[0],
  sampleRate,
  durationMs: Math.round((samples.length * 1000) / sampleRate),
  windowMs: WINDOW_MS,
  hopMs: HOP_MS,
  presentThresholdDbfs: PRESENT_DBFS,
  backgroundNoiseMs: noisyWindows * HOP_MS,
  switchGapAllowanceMs: switchGapMs,
  expected,
  forbidden,
  verdict: { missing, leaked, dropouts, pass: missing.length === 0 && leaked.length === 0 && dropouts === 0 },
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(report.verdict.pass ? 0 : 1);
