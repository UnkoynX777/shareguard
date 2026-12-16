import { describe, expect, it } from "vitest";
import { BackgroundRelay } from "../src/content/background-relay";
import type { ExtensionPort } from "../src/platform/browser/BrowserAdapter";
import { retryWithin, type RetryOptions } from "../src/shared/retry";

interface FakePort {
  port: ExtensionPort;
  posted: Record<string, unknown>[];
  deliver: (message: unknown) => void;
  drop: () => void;
}

function fakePort(reply?: (message: Record<string, unknown>, port: FakePort) => void): FakePort {
  const messageListeners: ((message: unknown) => void)[] = [];
  const disconnectListeners: (() => void)[] = [];
  const fake: FakePort = {
    posted: [],
    deliver: (message) => {
      for (const listener of messageListeners) listener(message);
    },
    drop: () => {
      for (const listener of disconnectListeners) listener();
    },
    port: {
      name: "content",
      postMessage: (message) => {
        const record = message as Record<string, unknown>;
        fake.posted.push(record);
        queueMicrotask(() => reply?.(record, fake));
      },
      disconnect: () => undefined,
      onMessage: { addListener: (listener) => messageListeners.push(listener) },
      onDisconnect: { addListener: (listener) => disconnectListeners.push(listener) },
    },
  };
  return fake;
}

function next(ports: FakePort[]): ExtensionPort {
  const port = ports.shift();
  if (!port) throw new Error("no more ports");
  return port.port;
}

const fastRetry = (attempt: () => Promise<void>, options: RetryOptions) =>
  retryWithin(attempt, { ...options, delays: [0], sleep: () => Promise.resolve() });

async function settle(): Promise<void> {
  for (let index = 0; index < 20; index++) await Promise.resolve();
}

function shareReady(port: FakePort): void {
  port.deliver({ type: "share-ready", requestId: 1 });
}

describe("background relay", () => {
  it("re-registers active shares on a new background port and keeps the page track", async () => {
    const first = fakePort();
    const second = fakePort((message, port) => {
      if (message.type === "resume-share") port.deliver({ type: "share-resumed", requestId: message.requestId });
    });
    const ports = [first, second];
    const toPage: Record<string, unknown>[] = [];
    const relay = new BackgroundRelay(
      () => next(ports),
      (message) => toPage.push(message),
      fastRetry,
    );

    relay.fromPage({ type: "begin-share", requestId: 1 });
    shareReady(first);
    first.drop();
    await settle();

    expect(second.posted).toContainEqual(expect.objectContaining({ type: "resume-share", sessions: 1 }));
    expect(toPage.map((message) => message.type)).not.toContain("capture-error");
    expect(toPage.map((message) => message.type)).not.toContain("share-resumed");
    second.deliver({ type: "audio", data: "AAAA", sequence: 3 });
    expect(toPage.at(-1)).toMatchObject({ type: "audio", sequence: 3 });
    expect(relay.activeSessions()).toBe(1);
  });

  it("fails closed when the background cannot be reached again", async () => {
    const first = fakePort();
    let connects = 0;
    const toPage: Record<string, unknown>[] = [];
    const relay = new BackgroundRelay(
      () => {
        connects += 1;
        if (connects === 1) return first.port;
        throw new Error("Extension context invalidated.");
      },
      (message) => toPage.push(message),
      (attempt, options) => retryWithin(attempt, { ...options, delays: [0, 1], budgetMs: 20 }),
    );

    relay.fromPage({ type: "begin-share", requestId: 1 });
    shareReady(first);
    first.drop();
    await new Promise((resolve) => setTimeout(resolve, 60));

    expect(toPage.at(-1)).toEqual({ type: "capture-error" });
    expect(relay.activeSessions()).toBe(0);
  });

  it("fails closed when the background refuses to resume", async () => {
    const first = fakePort();
    const refusing = () =>
      fakePort((message, port) => {
        if (message.type === "resume-share") port.deliver({ type: "share-failed", requestId: message.requestId });
      });
    let connects = 0;
    const toPage: Record<string, unknown>[] = [];
    const relay = new BackgroundRelay(
      () => (++connects === 1 ? first.port : refusing().port),
      (message) => toPage.push(message),
      (attempt, options) => retryWithin(attempt, { ...options, delays: [0, 1], budgetMs: 20 }),
    );

    relay.fromPage({ type: "begin-share", requestId: 1 });
    shareReady(first);
    first.drop();
    await new Promise((resolve) => setTimeout(resolve, 60));

    expect(toPage.at(-1)).toEqual({ type: "capture-error" });
  });

  it("does not reconnect when nothing is being shared", async () => {
    const first = fakePort();
    let connects = 0;
    const relay = new BackgroundRelay(
      () => {
        connects += 1;
        return first.port;
      },
      () => undefined,
      fastRetry,
    );
    relay.fromPage({ type: "get-enabled", requestId: 1 });
    first.drop();
    await settle();
    expect(connects).toBe(1);
  });
});
