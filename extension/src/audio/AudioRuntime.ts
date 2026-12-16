export interface AudioRuntime {
  isActive(): boolean;
  attach(context: AudioContext): Promise<void>;
  createTrack(): Promise<MediaStreamTrack>;
  pushPcm(pcm: ArrayBuffer, sequence?: number): void;
  release(): void;
  close(): Promise<void>;
}
