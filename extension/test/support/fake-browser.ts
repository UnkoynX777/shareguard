import type { ExtensionPort, PortSender } from "../../src/platform/browser/BrowserAdapter";

type Listener<T> = (value: T) => void;

export interface FakePortPair {
  port: ExtensionPort;
  received: Record<string, unknown>[];
  send: (message: unknown) => void;
  close: () => void;
}

function portPair(name: string, sender: PortSender | undefined, onPost: (message: Record<string, unknown>) => void) {
  const messageListeners: Listener<unknown>[] = [];
  const disconnectListeners: (() => void)[] = [];
  let open = true;
  const pair: FakePortPair = {
    received: [],
    send: (message) => {
      if (!open) return;
      for (const listener of messageListeners) listener(message);
    },
    close: () => {
      if (!open) return;
      open = false;
      for (const listener of disconnectListeners) listener();
    },
    port: {
      name,
      sender,
      postMessage: (message) => {
        if (!open) throw new Error("Attempting to use a disconnected port object");
        onPost(message as Record<string, unknown>);
      },
      disconnect: () => {
        open = false;
      },
      onMessage: { addListener: (listener) => messageListeners.push(listener) },
      onDisconnect: { addListener: (listener) => disconnectListeners.push(listener) },
    },
  };
  return pair;
}

export interface HelperOptions {
  missing?: boolean;
  holdSettled?: boolean;
  protocol?: number;
  processes?: Record<string, unknown>[];
}

export class FakeHelper {
  readonly sent: Record<string, unknown>[] = [];
  capturing = false;
  private readonly held: Record<string, unknown>[] = [];
  readonly pair: FakePortPair;

  constructor(
    private readonly options: HelperOptions,
    private readonly runtime: { lastError?: { message?: string } },
  ) {
    this.pair = portPair("native", undefined, (message) => {
      this.sent.push(message);
      queueMicrotask(() => {
        this.answer(message);
      });
    });
    if (options.missing) {
      queueMicrotask(() => {
        this.exit("Specified native messaging host not found.");
      });
    }
  }

  types(): unknown[] {
    return this.sent.map((message) => message.type);
  }

  exit(reason = "Native host has exited."): void {
    this.runtime.lastError = { message: reason };
    this.pair.close();
    this.runtime.lastError = undefined;
  }

  releaseSettled(): void {
    for (const message of this.held.splice(0)) this.pair.send(message);
  }

  frame(sequence: number): void {
    this.pair.send({ type: "AUDIO_FRAME", sequence, sampleRate: 48000, channels: 2, format: "s16le", data: "AAAA" });
  }

  private answer(message: Record<string, unknown>): void {
    const reply = (value: Record<string, unknown>) => {
      this.pair.send(value);
    };
    switch (message.type) {
      case "HELLO":
        reply({
          type: "HELLO_ACK",
          protocolVersion: this.options.protocol ?? 3,
          minProtocolVersion: 3,
          nativeVersion: "0.3.2",
          capabilities: {
            processLoopback: true,
            deviceIndependentCapture: true,
            privacyGate: true,
            architecture: "x64",
            windowsBuild: 26100,
            remoteSession: false,
            outputDevice: true,
          },
        });
        reply({ type: "PROCESS_SNAPSHOT", processes: this.options.processes ?? [] });
        break;
      case "GET_APP_ICONS":
        reply({
          type: "APP_ICONS",
          icons: (message.ids as string[]).map((id) => ({ id, png: id === "silent.exe" ? "" : "iVBORw==" })),
        });
        break;
      case "SET_LEVEL_METERS":
        if (message.enabled) reply({ type: "AUDIO_LEVELS", levels: [{ id: "spotify.exe", level: 60 }] });
        break;
      case "SET_AUDIO_POLICY": {
        const strategy = message.protectionEnabled ? "SingleProcessExclusion" : "SystemLoopback";
        const applied = {
          type: "AUDIO_POLICY_APPLIED",
          captureStrategy: strategy,
          blockedCount: (message.blocked as unknown[]).length,
          revision: message.revision,
        };
        if (!this.capturing) {
          reply({ ...applied, settled: true });
        } else {
          reply({ ...applied, settled: false });
          const settled = { ...applied, settled: true };
          if (this.options.holdSettled) this.held.push(settled);
          else reply(settled);
        }
        break;
      }
      case "START_CAPTURE":
        this.capturing = true;
        reply({ type: "CAPTURE_STARTED", captureStrategy: "SystemLoopback" });
        break;
      case "STOP_CAPTURE":
        this.capturing = false;
        reply({ type: "CAPTURE_STOPPED", captureStrategy: "SystemLoopback" });
        break;
      case "PING":
        reply({ type: "PONG" });
        break;
      default:
        break;
    }
  }
}

export class FakeBrowser {
  readonly storage = new Map<string, unknown>();
  readonly helpers: FakeHelper[] = [];
  readonly storageWrites: unknown[] = [];
  helperOptions: HelperOptions[] = [];
  defaultHelper: HelperOptions = {};
  readonly icons: Record<string, string>[] = [];
  readonly badges: string[] = [];
  readonly openedTabs: string[] = [];
  private connectListener: Listener<ExtensionPort> | null = null;
  private commandListener: Listener<string> | null = null;
  private installedListener: Listener<{ reason: string }> | null = null;
  readonly runtime: {
    lastError?: { message?: string };
    connectNative: (host: string) => ExtensionPort;
    connect: () => ExtensionPort;
    onConnect: { addListener: (listener: Listener<ExtensionPort>) => void };
    getURL: (path: string) => string;
    getManifest: () => { version: string };
    onInstalled: { addListener: (listener: Listener<{ reason: string }>) => void };
    openOptionsPage: () => void;
  };

  constructor() {
    this.runtime = {
      connectNative: () => {
        const helper = new FakeHelper(this.helperOptions.shift() ?? this.defaultHelper, this.runtime);
        this.helpers.push(helper);
        return helper.pair.port;
      },
      connect: () => {
        throw new Error("not used in the background");
      },
      onConnect: {
        addListener: (listener) => {
          this.connectListener = listener;
        },
      },
      getURL: (path) => `chrome-extension://test/${path}`,
      getManifest: () => ({ version: "0.3.2" }),
      onInstalled: {
        addListener: (listener) => {
          this.installedListener = listener;
        },
      },
      openOptionsPage: () => undefined,
    };
  }

  install(): void {
    (globalThis as { chrome?: unknown }).chrome = {
      runtime: this.runtime,
      storage: {
        local: {
          get: (key: string) => Promise.resolve({ [key]: this.storage.get(key) }),
          set: (items: Record<string, unknown>) => {
            for (const [key, value] of Object.entries(items)) {
              this.storage.set(key, value);
              this.storageWrites.push(value);
            }
            return Promise.resolve();
          },
        },
      },
      action: {
        setBadgeText: (details: { text: string }) => {
          this.badges.push(details.text);
        },
        setBadgeBackgroundColor: () => undefined,
        setIcon: (details: { path: Record<string, string> }) => {
          this.icons.push(details.path);
        },
      },
      notifications: { create: () => undefined },
      commands: {
        onCommand: {
          addListener: (listener: Listener<string>) => {
            this.commandListener = listener;
          },
        },
        getAll: () => Promise.resolve([{ name: "mute-share", shortcut: "Alt+Shift+M" }]),
      },
      tabs: {
        create: (properties: { url: string }) => {
          this.openedTabs.push(properties.url);
          return Promise.resolve();
        },
      },
    };
  }

  command(name: string): void {
    this.commandListener?.(name);
  }

  installed(reason: string): void {
    this.installedListener?.({ reason });
  }

  helper(): FakeHelper {
    const helper = this.helpers.at(-1);
    if (!helper) throw new Error("no helper started");
    return helper;
  }

  open(name: string, sender?: PortSender): FakePortPair {
    const pair: FakePortPair = portPair(name, sender, (message) => {
      pair.received.push(message);
    });
    this.connectListener?.(pair.port);
    return pair;
  }
}

export async function until(check: () => boolean, timeoutMs = 2000): Promise<void> {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error("condition not met in time");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
