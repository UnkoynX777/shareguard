import { PlaybackBuffer } from "../audio/PlaybackBuffer";
import { decodeS16Le } from "../audio/pcm";
import { PLAYBACK_OPTIONS } from "../shared/constants";

export const workletSource = `
const PlaybackBuffer = (${PlaybackBuffer.toString()});
const decodeS16Le = ${decodeS16Le.toString()};

class ShareGuardProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.playback = new PlaybackBuffer(${JSON.stringify(PLAYBACK_OPTIONS)});
    this.callbacks = 0;
    this.port.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) this.playback.push(decodeS16Le(event.data));
      else if (event.data instanceof Float32Array) this.playback.push(event.data);
    };
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    if (!output || !output[0]) return true;
    this.playback.pull(output[0], output[1] || output[0]);
    this.callbacks += 1;
    if (this.callbacks >= 750) {
      this.callbacks = 0;
      const stats = this.playback.stats();
      this.port.postMessage({
        type: "stats",
        underruns: stats.underruns,
        overruns: stats.trimmedFrames,
        buffered: stats.bufferedFrames,
        rate: stats.rate,
      });
    }
    return true;
  }
}
registerProcessor("shareguard-pcm", ShareGuardProcessor);
`;
