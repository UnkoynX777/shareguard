import { acceptPageChannel } from "../bridge/page-bridge";
import { PAGE_EVENT, PAGE_REQUEST, isPageRequest } from "../protocol/page-protocol";
import type { ExtensionPort } from "../platform/browser/BrowserAdapter";
import { browserAdapter } from "../platform/browser/adapters";

interface BridgeMessage {
  type?: string;
  requestId?: number;
  data?: string;
  sequence?: number;
  [key: string]: unknown;
}

let page: MessagePort | null = null;
let background: ExtensionPort | null = null;
let localSessions = 0;

function decodeBase64(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

function toPage(message: BridgeMessage): void {
  if (message.type === PAGE_EVENT.audio) {
    if (localSessions <= 0 || typeof message.data !== "string") return;
    const pcm = decodeBase64(message.data);
    page?.postMessage({ type: PAGE_EVENT.audio, pcm, sequence: message.sequence ?? 0 }, [pcm]);
    return;
  }
  if (message.type === PAGE_EVENT.shareReady) localSessions += 1;
  page?.postMessage(message);
}

function releaseIfIdle(messageType: string | undefined): void {
  const idle =
    messageType === PAGE_EVENT.enabled ||
    messageType === PAGE_REQUEST.endShare ||
    messageType === PAGE_EVENT.shareFailed ||
    messageType === "share-skipped";
  if (localSessions === 0 && idle) {
    background?.disconnect();
    background = null;
  }
}

function ensureBackground(): ExtensionPort {
  if (background) return background;
  const port = browserAdapter().connect("content");
  port.onMessage.addListener((message: unknown) => {
    if (!message || typeof message !== "object") return;
    const bridgeMessage = message as BridgeMessage;
    toPage(bridgeMessage);
    releaseIfIdle(bridgeMessage.type);
  });
  port.onDisconnect.addListener(() => {
    background = null;
    if (localSessions > 0) {
      localSessions = 0;
      page?.postMessage({ type: PAGE_EVENT.captureError });
    }
  });
  background = port;
  return port;
}

function fromPage(data: BridgeMessage): void {
  if (!data.type || !isPageRequest(data.type)) return;
  if (data.type === PAGE_REQUEST.endShare) localSessions = Math.max(0, localSessions - 1);
  ensureBackground().postMessage(data);
  if (data.type === PAGE_REQUEST.endShare) releaseIfIdle(PAGE_REQUEST.endShare);
}

acceptPageChannel((port) => {
  page = port;
  port.onmessage = (event: MessageEvent<unknown>) => {
    if (event.data && typeof event.data === "object") fromPage(event.data as BridgeMessage);
  };
});
