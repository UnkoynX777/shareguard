export function decodeS16Le(pcm: ArrayBuffer): Float32Array {
  const view = new DataView(pcm);
  const samples = Math.floor(pcm.byteLength / 2);
  const output = new Float32Array(samples);
  for (let index = 0; index < samples; index++) output[index] = view.getInt16(index * 2, true) / 32768;
  return output;
}
