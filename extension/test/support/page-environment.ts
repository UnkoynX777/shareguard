import { PAGE_CHANNEL } from "../../src/shared/constants";

type Listener = (event: { source: unknown; data: unknown }) => void;

export interface PageMessage {
  channel?: string;
  direction?: string;
  type?: string;
  requestId?: number;
}

export class FakeTrack {
  readyState: MediaStreamTrackState = "live";
  contentHint = "";
  private readonly listeners = new Map<string, (() => void)[]>();

  constructor(
    readonly kind: "audio" | "video",
    private readonly settings: MediaTrackSettings = {},
  ) {}

  getSettings(): MediaTrackSettings {
    return this.settings;
  }

  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  stop(): void {
    this.readyState = "ended";
  }

  endBySource(): void {
    this.readyState = "ended";
    for (const listener of this.listeners.get("ended") ?? []) listener();
  }
}

export class FakeStream {
  constructor(private tracks: FakeTrack[]) {}

  getAudioTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === "audio");
  }

  getVideoTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === "video");
  }

  addTrack(track: FakeTrack): void {
    this.tracks.push(track);
  }

  removeTrack(track: FakeTrack): void {
    this.tracks = this.tracks.filter((item) => item !== track);
  }
}

class FakeAudioContext {
  state = "running";
  sampleRate = 48000;
  audioWorklet = { addModule: () => Promise.resolve() };

  resume(): Promise<void> {
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.state = "closed";
    return Promise.resolve();
  }

  createMediaStreamDestination(): { stream: FakeStream; disconnect(): void } {
    return { stream: new FakeStream([new FakeTrack("audio")]), disconnect: () => undefined };
  }
}

class FakeAudioWorkletNode {
  port = { onmessage: null as unknown, postMessage: () => undefined };
  connect = (): undefined => undefined;
  disconnect = (): undefined => undefined;
}

export interface PageEnvironment {
  window: { postMessage(data: unknown): void; addEventListener(type: string, listener: Listener): void };
  sent: PageMessage[];
  displayMediaResult: FakeStream | null;
  reply(message: Record<string, unknown>): void;
}

export function installPageEnvironment(options: { answerExtension: boolean }): PageEnvironment {
  const listeners: Listener[] = [];
  const environment: PageEnvironment = {
    sent: [],
    displayMediaResult: null,
    window: {
      postMessage(data: unknown) {
        setTimeout(() => {
          for (const listener of listeners) listener({ source: environment.window, data });
        }, 0);
      },
      addEventListener(type: string, listener: Listener) {
        if (type === "message") listeners.push(listener);
      },
    },
    reply(message) {
      environment.window.postMessage({ channel: PAGE_CHANNEL, direction: "extension", ...message });
    },
  };

  if (options.answerExtension) {
    listeners.push(({ data }) => {
      const message = data as PageMessage;
      if (message.channel !== PAGE_CHANNEL || message.direction !== "page") return;
      environment.sent.push(message);
      if (message.type === "get-enabled")
        environment.reply({ type: "enabled", requestId: message.requestId, enabled: true });
      if (message.type === "begin-share") environment.reply({ type: "share-ready", requestId: message.requestId });
    });
  }

  class FakeMediaDevices {
    getDisplayMedia(): Promise<FakeStream> {
      return environment.displayMediaResult
        ? Promise.resolve(environment.displayMediaResult)
        : Promise.reject(new Error("No display media result was set."));
    }
  }

  const globals: Record<string, unknown> = {
    window: Object.assign(environment.window, {
      MediaDevices: FakeMediaDevices,
      setTimeout,
      clearTimeout,
    }),
    navigator: { mediaDevices: new FakeMediaDevices() },
    AudioContext: FakeAudioContext,
    AudioWorkletNode: FakeAudioWorkletNode,
  };
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  return environment;
}

export function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 10));
}
