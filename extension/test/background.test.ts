import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeBrowser, until, type FakePortPair } from "./support/fake-browser";
import type { PopupSnapshot } from "../src/shared/types";

const RULES_KEY = "shareguardRules";
let browser: FakeBrowser;

async function start(
  rules = { protectionEnabled: true, blockedApplications: ["discord.exe"], showAllProcesses: false, shareMuted: false },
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
      rules: {
        protectionEnabled: true,
        blockedApplications: ["discord.exe", "Spotify.exe"],
        showAllProcesses: false,
        shareMuted: false,
      },
    });
    await until(() => lastState(popup).status.applying);
    expect(browser.storageWrites).toHaveLength(writes);

    browser.helper().releaseSettled();
    await until(() => !lastState(popup).status.applying);
    expect(browser.storage.get(RULES_KEY)).toMatchObject({
      protectionEnabled: true,
      blockedApplications: ["discord.exe", "spotify.exe"],
      showAllProcesses: false,
      shareMuted: false,
      activeProfile: "meeting",
    });
    const saved = browser.storage.get(RULES_KEY) as { profiles: { id: string; blocked: string[] }[] };
    expect(saved.profiles.find((profile) => profile.id === "meeting")?.blocked).toEqual(["discord.exe", "spotify.exe"]);
    expect(saved.profiles.map((profile) => profile.id)).toEqual(["meeting", "game", "stream"]);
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
    await start({ protectionEnabled: false, blockedApplications: [], showAllProcesses: false, shareMuted: false });
    const page = content();
    await beginShare(page);

    expect(replies(page, "share-ready")).toHaveLength(1);
    expect(browser.helper().sent.find((message) => message.type === "SET_AUDIO_POLICY")).toMatchObject({
      protectionEnabled: false,
    });
  });

  it("keeps the original audio when protection is off and the helper is missing", async () => {
    await start({ protectionEnabled: false, blockedApplications: [], showAllProcesses: false, shareMuted: false });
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

  it("shows helper and page playback stats while sharing and drops malformed ones", async () => {
    await start();
    const popup = browser.open("popup");
    const page = content();
    await beginShare(page);

    browser.helper().pair.send({
      type: "STATS",
      captureStrategy: "SingleProcessExclusion",
      sources: 1,
      capturedFramesPerSecond: 48000,
      sentFramesPerSecond: 48000,
      queueMs: 50,
      underruns: 0,
      jitterDrops: 0,
      transportDrops: 0,
      discontinuities: 0,
      timerResyncs: 0,
      gateCloses: 0,
    });
    page.send({ type: "stats", stats: { bufferedMs: "lots" } });
    page.send({
      type: "stats",
      stats: { bufferedMs: 160, underruns: 0, overruns: 0, sequenceGaps: 0, jitterMs: 1.5, ratePpm: -120 },
    });
    await until(() => lastState(popup).status.playbackStats !== null && lastState(popup).status.helperStats !== null);

    expect(lastState(popup).status.helperStats).toMatchObject({ queueMs: 50, sources: 1 });
    expect(lastState(popup).status.playbackStats).toEqual({
      origin: "https://meet.example",
      bufferedMs: 160,
      underruns: 0,
      overruns: 0,
      sequenceGaps: 0,
      jitterMs: 1.5,
      ratePpm: -120,
    });
  });

  it("mutes the share from the shortcut and unmutes it when the share ends", async () => {
    await start();
    const page = content();
    await beginShare(page);

    browser.command("mute-share");
    await until(() => browser.helper().sent.some((message) => message.muteAll === true));
    await until(() => (browser.storage.get(RULES_KEY) as { shareMuted?: boolean }).shareMuted === true);
    expect(browser.badges.at(-1)).toBe("MUTE");

    page.send({ type: "end-share" });
    await until(() => (browser.storage.get(RULES_KEY) as { shareMuted?: boolean }).shareMuted === false);
    expect(browser.badges.at(-1)).toBe("");
  });

  it("shows the sharing icon during a share and the error icon without the helper", async () => {
    await start();
    const page = content();
    await beginShare(page);
    await until(() => browser.icons.some((icon) => icon[16] === "icons/action-sharing-16.png"));

    await start();
    browser.defaultHelper = { missing: true };
    const popup = browser.open("popup");
    await until(() => lastState(popup).status.problem === "helper-missing");
    expect(browser.icons.at(-1)?.[16]).toBe("icons/action-error-16.png");
  });

  it("opens the setup guide on first install only", async () => {
    await start();
    browser.installed("update");
    browser.installed("install");
    expect(browser.openedTabs).toEqual(["chrome-extension://test/onboarding.html"]);
  });

  it("sends icons and live levels to an open popup and stops metering when it closes", async () => {
    vi.resetModules();
    browser = new FakeBrowser();
    browser.defaultHelper = {
      protocol: 4,
      processes: [
        {
          id: "spotify.exe",
          rootPid: 5,
          name: "Spotify",
          executable: "Spotify.exe",
          audioActive: true,
          processCount: 1,
        },
      ],
    };
    browser.install();
    const background = await import("../src/background/service-worker");
    background.startBackground();
    const popup = browser.open("popup");
    await until(() => replies(popup, "levels").some((message) => Object.keys(message.levels as object).length > 0));
    await until(() => replies(popup, "icons").some((message) => "spotify.exe" in (message.icons as object)));
    expect(browser.helper().sent.filter((message) => message.type === "GET_APP_ICONS")).toHaveLength(1);

    popup.close();
    await until(() => browser.helper().sent.some((message) => message.type === "SET_LEVEL_METERS" && !message.enabled));
  });

  it("asks nothing new of a protocol 3 helper", async () => {
    await start();
    const popup = browser.open("popup");
    await until(() => lastState(popup).status.nativeConnected);
    const types = browser.helper().types();
    expect(types).not.toContain("GET_APP_ICONS");
    expect(types).not.toContain("SET_LEVEL_METERS");
  });
});
