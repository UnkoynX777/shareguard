import { describe, expect, it, vi } from "vitest";
import { ORPHAN_TIMEOUT_MS, SessionController } from "../src/background/session-controller";
import type { NativeConnection } from "../src/background/native-connection";
import type { ExtensionPort, PortSender } from "../src/platform/browser/BrowserAdapter";
import type { NativeMessage } from "../src/shared/types";

function fakeNative() {
  let listener: (message: NativeMessage) => void = () => undefined;
  const sent: { type: string }[] = [];
  const native = {
    addListener: (next: (message: NativeMessage) => void) => {
      listener = next;
    },
    connected: () => true,
    send: (message: { type: string }) => {
      sent.push(message);
      if (message.type === "START_CAPTURE")
        queueMicrotask(() => {
          listener({ type: "CAPTURE_STARTED", captureStrategy: "SystemLoopback" });
        });
    },
  };
  return { native: native as unknown as NativeConnection, sent };
}

function fakePort(sender: PortSender) {
  const posted: unknown[] = [];
  const port: ExtensionPort = {
    name: "content",
    sender,
    postMessage: (message) => posted.push(message),
    disconnect: () => undefined,
    onMessage: { addListener: () => undefined },
    onDisconnect: { addListener: () => undefined },
  };
  return { port, posted };
}

describe("session controller", () => {
  it("reports the origin and tab of each active share", async () => {
    const { native } = fakeNative();
    const sessions = new SessionController(native, vi.fn());
    const meet = fakePort({ tab: { id: 4 }, url: "https://meet.google.com/abc-defg" });
    const idle = fakePort({ tab: { id: 5 }, origin: "https://example.com" });

    await sessions.begin(sessions.addClient(meet.port));
    sessions.addClient(idle.port);

    expect(sessions.activeShares()).toEqual([{ origin: "https://meet.google.com", tabId: 4 }]);
  });

  it("asks only the matching tab and origin to stop", async () => {
    const { native } = fakeNative();
    const sessions = new SessionController(native, vi.fn());
    const first = fakePort({ tab: { id: 4 }, origin: "https://meet.google.com" });
    const second = fakePort({ tab: { id: 7 }, origin: "https://meet.google.com" });
    await sessions.begin(sessions.addClient(first.port));
    await sessions.begin(sessions.addClient(second.port));

    sessions.stop(7, "https://meet.google.com");

    expect(first.posted).not.toContainEqual({ type: "stop-share" });
    expect(second.posted).toContainEqual({ type: "stop-share" });
  });

  it("ends a share whose page stopped reporting and stops the capture", async () => {
    const { native, sent } = fakeNative();
    const sessions = new SessionController(native, vi.fn());
    const page = fakePort({ tab: { id: 4 }, origin: "https://meet.google.com" });
    const client = sessions.addClient(page.port, 0);
    await sessions.begin(client);

    sessions.sweep(ORPHAN_TIMEOUT_MS);
    expect(sessions.sharing()).toBe(true);

    sessions.sweep(ORPHAN_TIMEOUT_MS + 1);
    expect(sessions.sharing()).toBe(false);
    expect(page.posted).toContainEqual({ type: "stop-share" });
    expect(sent.map((message) => message.type)).toContain("STOP_CAPTURE");
  });

  it("rejects waiting requests at once when the helper is lost, then resumes the same shares", async () => {
    const { native, sent } = fakeNative();
    const sessions = new SessionController(native, vi.fn());
    const page = fakePort({ tab: { id: 4 }, origin: "https://meet.google.com" });
    await sessions.begin(sessions.addClient(page.port));

    const waiting = sessions.waitFor((message) => message.type === "PONG", 60000);
    sessions.nativeLost();
    await expect(waiting).rejects.toThrow();
    expect(sessions.isCapturing()).toBe(false);
    expect(sessions.sharing()).toBe(true);

    await sessions.resume();
    expect(sessions.isCapturing()).toBe(true);
    expect(sent.filter((message) => message.type === "START_CAPTURE")).toHaveLength(2);
    expect(page.posted).not.toContainEqual(expect.objectContaining({ type: "capture-error" }));
  });
});
