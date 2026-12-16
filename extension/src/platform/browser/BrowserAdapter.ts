export type BrowserFamily = "chromium" | "firefox";

export interface PortSender {
  tab?: { id?: number };
  frameId?: number;
  url?: string;
  origin?: string;
}

export interface ExtensionPort {
  name: string;
  sender?: PortSender;
  postMessage(message: unknown): void;
  disconnect(): void;
  onMessage: { addListener(listener: (message: unknown) => void): void };
  onDisconnect: { addListener(listener: () => void): void };
}

export interface BrowserCapabilities {
  nativeMessaging: boolean;
  mainWorldInjection: boolean;
  backgroundServiceWorker: boolean;
  backgroundDocument: boolean;
  offscreenDocument: boolean;
  webAudio: boolean;
  audioWorklet: boolean;
  displayMedia: boolean;
}

export interface BrowserAdapter {
  family(): BrowserFamily;
  connectNative(host: string): ExtensionPort;
  connect(name: string): ExtensionPort;
  onConnect(listener: (port: ExtensionPort) => void): void;
  getStorage(key: string): Promise<unknown>;
  setStorage(key: string, value: unknown): Promise<void>;
  getRuntimeUrl(path: string): string;
  extensionVersion(): string;
  setBadge(text: string, color?: string, tabId?: number): Promise<void>;
  notify(id: string, title: string, message: string): Promise<void>;
  setIcon(paths: Record<string, string>): Promise<void>;
  openOptionsPage(): Promise<void>;
  openTab(url: string): Promise<void>;
  onCommand(listener: (command: string) => void): void;
  onInstalled(listener: (reason: string) => void): void;
  commandShortcut(name: string): Promise<string>;
  lastDisconnectReason(): string;
}
