import { acceptPageChannel } from "../bridge/page-bridge";
import { browserAdapter } from "../platform/browser/adapters";
import { BackgroundRelay, type BridgeMessage } from "./background-relay";

let page: MessagePort | null = null;

const relay = new BackgroundRelay(
  () => browserAdapter().connect("content"),
  (message, transfer) => {
    if (transfer) page?.postMessage(message, transfer);
    else page?.postMessage(message);
  },
);

acceptPageChannel((port) => {
  page = port;
  port.onmessage = (event: MessageEvent<unknown>) => {
    if (event.data && typeof event.data === "object") relay.fromPage(event.data as BridgeMessage);
  };
});
