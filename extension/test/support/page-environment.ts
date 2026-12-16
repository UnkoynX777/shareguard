export interface PageMessage {
  type?: string;
  requestId?: number;
  enabled?: boolean;
  pcm?: ArrayBuffer;
  sequence?: number;
}

export interface FakeTrack extends MediaStreamTrack {
  endBySource(): void;
}

export interface FakeStream extends MediaStream {
  getAudioTracks(): FakeTrack[];
  getVideoTracks(): FakeTrack[];
}

export interface PageEnvironment {
  createTrack(kind: "audio" | "video", settings?: MediaTrackSettings): FakeTrack;
  createStream(tracks: FakeTrack[]): FakeStream;
  setDisplayMedia(result: FakeStream | Error): void;
  displayMediaCalls: { receiver: unknown; constraints: unknown }[];
  postWindowMessage(data: unknown): void;
}

export function installPageEnvironment(): PageEnvironment {
  const windowTarget = new EventTarget();
  const documentTarget = new EventTarget();
  let displayMediaResult: FakeStream | Error = new Error("No display media result was set.");
  const displayMediaCalls: PageEnvironment["displayMediaCalls"] = [];

  class Track extends EventTarget {
    readyState: MediaStreamTrackState = "live";
    contentHint = "";

    constructor(
      readonly kind: "audio" | "video",
      private readonly settings: MediaTrackSettings = {},
    ) {
      super();
    }

    getSettings(): MediaTrackSettings {
      return this.settings;
    }

    stop(): void {
      this.readyState = "ended";
    }

    clone(): Track {
      return new Track(this.kind, this.settings);
    }

    endBySource(): void {
      this.readyState = "ended";
      this.dispatchEvent(new Event("ended"));
    }
  }

  class Stream {
    constructor(private tracks: Track[]) {}

    getAudioTracks(): Track[] {
      return this.tracks.filter((track) => track.kind === "audio");
    }

    getVideoTracks(): Track[] {
      return this.tracks.filter((track) => track.kind === "video");
    }

    addTrack(track: Track): void {
      this.tracks.push(track);
    }

    removeTrack(track: Track): void {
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

    createMediaStreamDestination(): { stream: Stream; disconnect(): void } {
      return { stream: new Stream([new Track("audio")]), disconnect: () => undefined };
    }
  }

  class FakeAudioWorkletNode {
    port = { onmessage: null as unknown, postMessage: () => undefined };
    connect = (): undefined => undefined;
    disconnect = (): undefined => undefined;
  }

  class FakeMediaDevices {
    getDisplayMedia(constraints?: unknown): Promise<FakeStream> {
      displayMediaCalls.push({ receiver: this, constraints });
      return displayMediaResult instanceof Error
        ? Promise.reject(displayMediaResult)
        : Promise.resolve(displayMediaResult);
    }
  }

  const fakeWindow = Object.assign(windowTarget, {
    MediaDevices: FakeMediaDevices,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    postMessage(data: unknown) {
      setTimeout(() => windowTarget.dispatchEvent(new MessageEvent("message", { data, source: null })), 0);
    },
  });

  const globals: Record<string, unknown> = {
    window: fakeWindow,
    document: documentTarget,
    navigator: { mediaDevices: new FakeMediaDevices() },
    MediaStream: Stream,
    MediaStreamTrack: Track,
    AudioContext: FakeAudioContext,
    AudioWorkletNode: FakeAudioWorkletNode,
  };
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }

  return {
    createTrack: (kind, settings) => new Track(kind, settings) as unknown as FakeTrack,
    createStream: (tracks) => new Stream(tracks as unknown as Track[]) as unknown as FakeStream,
    setDisplayMedia(result) {
      displayMediaResult = result;
    },
    displayMediaCalls,
    postWindowMessage: (data) => {
      fakeWindow.postMessage(data);
    },
  };
}

export interface FakeContentScript {
  received: PageMessage[];
  send(message: PageMessage): void;
}

export function acceptAsContentScript(): FakeContentScript {
  const content: FakeContentScript = { received: [], send: () => undefined };
  document.addEventListener("shareguard:connect", (event) => {
    const port = (event as MessageEvent).ports[0];
    if (!port) return;
    content.send = (message) => {
      port.postMessage(message);
    };
    port.onmessage = (message: MessageEvent<PageMessage>) => {
      content.received.push(message.data);
      if (message.data.type === "get-enabled") {
        port.postMessage({ type: "enabled", requestId: message.data.requestId, enabled: true });
      }
      if (message.data.type === "begin-share") {
        port.postMessage({ type: "share-ready", requestId: message.data.requestId });
      }
    };
  });
  return content;
}

export function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 20));
}
