import type { ExtensionPort } from "../platform/browser/BrowserAdapter";
import { browserAdapter } from "../platform/browser/adapters";
import type { ExtensionRules, PopupSnapshot } from "../shared/types";

export interface StateConnection {
  send(rules: ExtensionRules): void;
}

export function watchState(onState: (state: PopupSnapshot) => void, retryWhileDisconnectedMs = 0): StateConnection {
  const adapter = browserAdapter();
  let port: ExtensionPort | null = null;
  let connected = false;
  const open = (): void => {
    const next = adapter.connect("popup");
    port = next;
    next.onMessage.addListener((message: unknown) => {
      if (!message || typeof message !== "object") return;
      const state = message as { type?: string; state?: PopupSnapshot };
      if (state.type !== "state" || !state.state) return;
      connected = state.state.status.nativeConnected;
      onState(state.state);
    });
    next.postMessage({ type: "get-state" });
  };
  open();
  if (retryWhileDisconnectedMs > 0) {
    window.setInterval(() => {
      if (connected || !port) return;
      port.disconnect();
      open();
    }, retryWhileDisconnectedMs);
  }
  return {
    send: (rules) => {
      port?.postMessage({ type: "set-rules", rules });
    },
  };
}
