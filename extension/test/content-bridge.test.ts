import { beforeEach, describe, expect, it, vi } from "vitest";
import { flush, installPageEnvironment, type PageEnvironment, type PageMessage } from "./support/page-environment";

const toBackground: PageMessage[] = [];
let fromBackground: (message: unknown) => void = () => undefined;

vi.mock("../src/platform/browser/adapters", () => ({
  browserAdapter: () => ({
    connect: (name: string) => ({
      name,
      postMessage: (message: PageMessage) => toBackground.push(message),
      disconnect: () => undefined,
      onMessage: {
        addListener: (listener: (message: unknown) => void) => {
          fromBackground = listener;
        },
      },
      onDisconnect: { addListener: () => undefined },
    }),
  }),
}));

let page: PageEnvironment;

async function connectHook(): Promise<{ port: MessagePort; received: PageMessage[] }> {
  const { openPageChannel } = await import("../src/bridge/page-bridge");
  const port = openPageChannel();
  const received: PageMessage[] = [];
  port.onmessage = (event: MessageEvent<PageMessage>) => received.push(event.data);
  return { port, received };
}

function types(messages: PageMessage[]): (string | undefined)[] {
  return messages.map((message) => message.type);
}

beforeEach(async () => {
  vi.resetModules();
  toBackground.length = 0;
  page = installPageEnvironment();
  await import("../src/content/content-script");
});

describe("content bridge", () => {
  it("forwards requests from the page hook", async () => {
    const hook = await connectHook();

    hook.port.postMessage({ type: "get-enabled", requestId: 1 });
    await flush();

    expect(types(toBackground)).toEqual(["get-enabled"]);
  });

  it("ignores begin-share posted with window.postMessage", async () => {
    await connectHook();

    page.postWindowMessage({ channel: "shareguard", direction: "page", type: "begin-share", requestId: 7 });
    await flush();

    expect(types(toBackground)).not.toContain("begin-share");
  });

  it("ignores a second channel opened by a page script", async () => {
    await connectHook();
    const intruder = await connectHook();

    intruder.port.postMessage({ type: "begin-share", requestId: 9 });
    await flush();

    expect(types(toBackground)).not.toContain("begin-share");
  });

  it("stops accepting a channel once the page starts running", async () => {
    await flush();
    const late = await connectHook();

    late.port.postMessage({ type: "begin-share", requestId: 3 });
    await flush();

    expect(types(toBackground)).not.toContain("begin-share");
  });

  it("delivers audio to the hook only during a share, as transferred PCM", async () => {
    const hook = await connectHook();
    hook.port.postMessage({ type: "get-enabled", requestId: 1 });
    await flush();

    fromBackground({ type: "audio", data: "AQACAA==", sequence: 1 });
    fromBackground({ type: "share-ready", requestId: 2 });
    fromBackground({ type: "audio", data: "AQACAA==", sequence: 2 });
    await flush();

    const audio = hook.received.filter((message) => message.type === "audio");
    expect(audio).toHaveLength(1);
    expect(audio[0]?.sequence).toBe(2);
    expect(new Uint8Array(audio[0]?.pcm ?? new ArrayBuffer(0))).toEqual(new Uint8Array([1, 0, 2, 0]));
  });
});
