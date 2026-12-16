const CONNECT_EVENT = "shareguard:connect";

export function openPageChannel(): MessagePort {
  const channel = new MessageChannel();
  document.dispatchEvent(new MessageEvent(CONNECT_EVENT, { ports: [channel.port2] }));
  return channel.port1;
}

export function acceptPageChannel(onPort: (port: MessagePort) => void): void {
  const listener = (event: Event) => {
    const port = (event as MessageEvent).ports[0];
    if (!port) return;
    event.stopImmediatePropagation();
    stopListening();
    onPort(port);
  };
  const stopListening = () => {
    document.removeEventListener(CONNECT_EVENT, listener, true);
  };
  document.addEventListener(CONNECT_EVENT, listener, true);
  setTimeout(stopListening, 0);
}
