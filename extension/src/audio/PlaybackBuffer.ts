export interface PlaybackOptions {
  capacityFrames: number;
  targetFrames: number;
  trimAboveFrames: number;
  maxRateDeviation: number;
}

export interface PlaybackStats {
  bufferedFrames: number;
  underruns: number;
  trimmedFrames: number;
  rate: number;
}

export class PlaybackBuffer {
  private readonly left: Float32Array;
  private readonly right: Float32Array;
  private readonly capacity: number;
  private readonly target: number;
  private readonly trimAbove: number;
  private readonly maxDeviation: number;
  private readIndex = 0;
  private writeIndex = 0;
  private available = 0;
  private fraction = 0;
  private smoothed = 0;
  private started = false;
  private fadeIn = 0;
  private underruns = 0;
  private trimmed = 0;
  private rate = 1;

  constructor(options: PlaybackOptions) {
    this.capacity = options.capacityFrames;
    this.target = options.targetFrames;
    this.trimAbove = options.trimAboveFrames;
    this.maxDeviation = options.maxRateDeviation;
    this.left = new Float32Array(this.capacity);
    this.right = new Float32Array(this.capacity);
  }

  push(interleaved: Float32Array): void {
    const frames = interleaved.length >> 1;
    for (let frame = 0; frame < frames; frame++) {
      if (this.available === this.capacity) this.skip(1);
      this.left[this.writeIndex] = interleaved[frame * 2] ?? 0;
      this.right[this.writeIndex] = interleaved[frame * 2 + 1] ?? 0;
      this.writeIndex = (this.writeIndex + 1) % this.capacity;
      this.available += 1;
    }
    if (this.available > this.trimAbove) {
      const excess = this.available - this.target;
      this.skip(excess);
      this.trimmed += excess;
      this.smoothed = this.available;
    }
  }

  pull(left: Float32Array, right: Float32Array): void {
    const frames = left.length;
    if (!this.started) {
      if (this.available < this.target) {
        left.fill(0);
        right.fill(0);
        return;
      }
      this.started = true;
      this.fadeIn = 64;
      this.smoothed = this.available;
    }
    this.smoothed += (this.available - this.smoothed) * 0.005;
    const error = (this.smoothed - this.target) / this.target;
    this.rate = 1 + Math.max(-this.maxDeviation, Math.min(this.maxDeviation, error * 0.002));
    for (let index = 0; index < frames; index++) {
      if (this.available < 2) {
        left.fill(0, index);
        right.fill(0, index);
        this.started = false;
        this.underruns += 1;
        return;
      }
      const next = (this.readIndex + 1) % this.capacity;
      let leftSample = (this.left[this.readIndex] ?? 0) * (1 - this.fraction) + (this.left[next] ?? 0) * this.fraction;
      let rightSample =
        (this.right[this.readIndex] ?? 0) * (1 - this.fraction) + (this.right[next] ?? 0) * this.fraction;
      if (this.fadeIn > 0) {
        const gain = (64 - this.fadeIn) / 64;
        leftSample *= gain;
        rightSample *= gain;
        this.fadeIn -= 1;
      }
      left[index] = leftSample;
      right[index] = rightSample;
      this.fraction += this.rate;
      while (this.fraction >= 1) {
        this.fraction -= 1;
        this.skip(1);
      }
    }
  }

  stats(): PlaybackStats {
    return { bufferedFrames: this.available, underruns: this.underruns, trimmedFrames: this.trimmed, rate: this.rate };
  }

  private skip(frames: number): void {
    const count = Math.min(frames, this.available);
    this.readIndex = (this.readIndex + count) % this.capacity;
    this.available -= count;
  }
}
