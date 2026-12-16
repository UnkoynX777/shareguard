import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeBrowser, until, type FakePortPair } from "./support/fake-browser";
import type { PopupSnapshot } from "../src/shared/types";

const RULES_KEY = "shareguardRules";
let browser: FakeBrowser;

async function start(
  rules = { protectionEnabled: true, blockedApplications: ["discord.exe"], showAllProcesses: false },
) {
  vi.resetModules();
  browser = new FakeBrowser();
  browser.storage.set(RULES_KEY, rules);
  browser.install();
  const background = await import("../src/background/service-worker");
  background.startBackground();
}

function content(): FakePortPair {
  return browser.open("content", { tab: { id: 4 }, origin: "https://meet.example" });
}

function replies(port: FakePortPair, type: string): Record<string, unknown>[] {
  return port.received.filter((message) => message.type === type);
}

function lastState(port: FakePortPair): PopupSnapshot {
  const states = replies(port, "state");
  return states.at(-1)?.state as PopupSnapshot;
}

async function beginShare(port: FakePortPair): Promise<void> {
  port.send({ type: "begin-share", requestId: 1 });
  await until(() => port.received.some((message) => message.requestId === 1));
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("background", () => {
  it("applies the policy before it starts the capture", async () => {
    await start();
    const page = content();
    await beginShare(page);

    expect(replies(page, "share-ready")).toHaveLength(1);
    const types = browser.helper().types();
    expect(types.indexOf("SET_AUDIO_POLICY")).toBeLessThan(types.indexOf("START_CAPTURE"));
  });

  it("saves new rules only after the helper confirms them", async () => {
    await start();
    browser.defaultHelper = { holdSettled: true };
    const popup = browser.open("popup");
    const page = content();
    await beginShare(page);
    await until(() => lastState(popup).status.nativeConnected);
    const writes = browser.storageWrites.length;

    popup.send({
      type: "set-rules",
      rules: { protectionEnabled: true, blockedApplications: ["discord.exe", "Spotify.exe"], showAllProcesses: false },
    });
    await until(() => lastState(popup).status.applying);
    expect(browser.storageWrites).toHaveLength(writes);

    browser.helper().releaseSettled();
    await until(() => !lastState(popup).status.applying);
    expect(browser.storage.get(RULES_KEY)).toEqual({
      protectionEnabled: true,
      blockedApplications: ["discord.exe", "spotify.exe"],
      showAllProcesses: false,
    });
  });

  it("restarts the helper and resumes the same share when it exits", async () => {
    await start();
    const page = content();
    await beginShare(page);
    const first = browser.helper();

    first.exit();
    await until(() => browser.helpers.length === 2 && browser.helper().capturing);
    const second = browser.helper();
    expect(second.types()).toEqual(["HELLO", "SET_AUDIO_POLICY", "START_CAPTURE"]);
    expect(replies(page, "capture-error")).toHaveLength(0);

    second.frame(7);
    await until(() => replies(page, "audio").length > 0);
    expect(replies(page, "audio")[0]).toMatchObject({ sequence: 7 });
  });

  it("fails the share closed when the helper cannot come back", async () => {
    await start();
    const page = content();
    await beginShare(page);
    browser.runtime.connectNative = () => {
      throw new Error("Native host has exited.");
    };

    browser.helper().exit();
    await until(() => replies(page, "capture-error").length > 0, 7000);
  }, 10000);

  it("routes a share through the helper even with protection off", async () => {
    await start({ protectionEnabled: false, blockedApplications: [], showAllProcesses: false });
    const page = content();
    await beginShare(page);

    expect(replies(page, "share-ready")).toHaveLength(1);
    expect(browser.helper().sent.find((message) => message.type === "SET_AUDIO_POLICY")).toMatchObject({
      protectionEnabled: false,
    });
  });

  it("keeps the original audio when protection is off and the helper is missing", async () => {
    await start({ protectionEnabled: false, blockedApplications: [], showAllProcesses: false });
    browser.defaultHelper = { missing: true };
    const page = content();
    await beginShare(page);

    expect(replies(page, "share-skipped")).toHaveLength(1);
  });

  it("fails closed when protection is on and the helper is missing", async () => {
    await start();
    browser.defaultHelper = { missing: true };
    const page = content();
    await beginShare(page);

    expect(replies(page, "share-failed")).toHaveLength(1);
  });

  it("resumes shares that a content script re-registers after a restart", async () => {
    await start();
    const page = content();
    page.send({ type: "resume-share", requestId: -1, sessions: 2 });
    await until(() => page.received.some((message) => message.requestId === -1));

    expect(replies(page, "share-resumed")).toHaveLength(1);
    expect(browser.helper().types()).toContain("START_CAPTURE");
  });
});
