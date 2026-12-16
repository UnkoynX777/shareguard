import { openPageChannel } from "../bridge/page-bridge";
import { natives } from "./natives";

export interface ExtensionMessage {
  type?: string;
  requestId?: number;
  enabled?: boolean;
  message?: string;
  pcm?: ArrayBuffer;
  sequence?: number;
}

const port = openPageChannel();
let handler: (message: ExtensionMessage) => void = () => undefined;
port.onmessage = (event: MessageEvent<ExtensionMessage>) => {
  handler(event.data);
};

export function onExtensionMessage(next: (message: ExtensionMessage) => void): void {
  handler = next;
}

export function postToExtension(message: Record<string, unknown>): void {
  natives.post(port, message);
}
