import { HOST_NAME } from "../shared/constants";
import type { NativeMessage } from "../shared/types";
import { parseHelperMessage, type ClientMessage } from "../protocol/generated";
import type { ExtensionPort } from "../platform/browser/BrowserAdapter";
import { browserAdapter } from "../platform/browser/adapters";

export type NativeListener = (message: NativeMessage) => void;

export class NativeConnection {
  private port: ExtensionPort | null = null;
  private readonly listeners = new Set<NativeListener>();
  private readonly disconnectListeners = new Set<(reason: string) => void>();

  connected(): boolean {
    return this.port !== null;
  }

  addListener(listener: NativeListener): void {
    this.listeners.add(listener);
  }

  onDisconnect(listener: (reason: string) => void): void {
    this.disconnectListeners.add(listener);
  }

  connect(): void {
    if (this.port) return;
    const port = browserAdapter().connectNative(HOST_NAME);
    this.port = port;
    port.onMessage.addListener((value: unknown) => {
      if (this.port !== port) return;
      let message: NativeMessage;
      try {
        message = parseHelperMessage(value);
      } catch (error) {
        console.warn("ShareGuard ignored a malformed native message.", error);
        return;
      }
      for (const listener of this.listeners) listener(message);
    });
    port.onDisconnect.addListener(() => {
      if (this.port !== port) return;
      this.port = null;
      const reason = browserAdapter().lastDisconnectReason();
      for (const listener of this.disconnectListeners) listener(reason);
    });
  }

  send(message: ClientMessage): void {
    this.connect();
    this.port?.postMessage(message);
  }

  disconnect(): void {
    const port = this.port;
    this.port = null;
    try {
      port?.disconnect();
    } catch {
      return;
    }
  }
}
