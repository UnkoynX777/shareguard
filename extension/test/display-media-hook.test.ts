import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  acceptAsContentScript,
  flush,
  installPageEnvironment,
  type FakeContentScript,
  type FakeStream,
  type FakeTrack,
  type PageEnvironment,
} from "./support/page-environment";

let page: PageEnvironment;
let content: FakeContentScript;

async function loadHook(shareReply?: string): Promise<void> {
  vi.resetModules();
  page = installPageEnvironment();
  content = acceptAsContentScript(shareReply);
  await import("../src/page/display-media-hook");
  await flush();
}

function devices(): MediaDevices {
  return (globalThis as unknown as { navigator: { mediaDevices: MediaDevices } }).navigator.mediaDevices;
}

function sentTypes(): (string | undefined)[] {
  return content.received.map((message) => message.type);
}

async function share(surface: DisplayCaptureSurfaceType): Promise<{ stream: FakeStream; original: FakeTrack }> {
  const original = page.createTrack("audio");
  page.setDisplayMedia(page.createStream([page.createTrack("video", { displaySurface: surface }), original]));
  const stream = (await devices().getDisplayMedia({ video: true, audio: true })) as FakeStream;
  await flush();
  return { stream, original };
}

beforeEach(async () => {
  await loadHook();
});

describe("display media hook", () => {
  it("passes the receiver and constraints to the browser", async () => {
    const constraints = { video: true, audio: true };
    page.setDisplayMedia(page.createStream([page.createTrack("video", { displaySurface: "monitor" })]));

    await devices().getDisplayMedia(constraints);

    expect(page.displayMediaCalls).toEqual([{ receiver: devices(), constraints }]);
  });

  it("passes a cancelled picker through unchanged", async () => {
    const error = new DOMException("Permission denied", "NotAllowedError");
    page.setDisplayMedia(error);

    await expect(devices().getDisplayMedia({ video: true, audio: true })).rejects.toBe(error);
    expect(sentTypes()).not.toContain("begin-share");
  });

  it("replaces the system audio of a monitor share with the filtered track", async () => {
    const { stream, original } = await share("monitor");

    expect(sentTypes()).toContain("begin-share");
    expect(stream.getAudioTracks()).toHaveLength(1);
    expect(stream.getAudioTracks()[0]).not.toBe(original);
    expect(original.readyState).toBe("ended");
  });

  it("replaces the audio of a window share", async () => {
    const { stream, original } = await share("window");

    expect(stream.getAudioTracks()[0]).not.toBe(original);
  });

  it("keeps the original audio when the helper is unavailable and protection is off", async () => {
    await loadHook("share-skipped");
    const { stream, original } = await share("monitor");

    expect(sentTypes()).toContain("begin-share");
    expect(stream.getAudioTracks()).toEqual([original]);
    expect(original.readyState).toBe("live");
  });

  it("removes the audio when protection is on and the helper fails", async () => {
    await loadHook("share-failed");
    const { stream } = await share("monitor");

    expect(stream.getAudioTracks()).toHaveLength(0);
    expect(stream.getVideoTracks()).toHaveLength(1);
  });

  it("keeps the tab's own audio when a browser tab is shared", async () => {
    const { stream, original } = await share("browser");

    expect(stream.getAudioTracks()).toHaveLength(1);
    expect(stream.getAudioTracks()[0]).toBe(original);
    expect(sentTypes()).not.toContain("begin-share");
  });

  it("ends the share when the source ends the video track", async () => {
    const { stream } = await share("monitor");

    stream.getVideoTracks()[0]?.endBySource();
    await flush();

    expect(sentTypes()).toContain("end-share");
  });

  it("ends the share when the site calls stop() on the protected track", async () => {
    const { stream } = await share("monitor");

    stream.getAudioTracks()[0]?.stop();
    await flush();

    expect(sentTypes()).toContain("end-share");
  });

  it("ends the share when the site stops the video track", async () => {
    const { stream } = await share("monitor");

    stream.getVideoTracks()[0]?.stop();
    await flush();

    expect(sentTypes()).toContain("end-share");
  });

  it("keeps the share while a clone of the protected track is live", async () => {
    const { stream } = await share("monitor");
    const [protectedTrack] = stream.getAudioTracks();
    const copy = protectedTrack?.clone();

    protectedTrack?.stop();
    await flush();
    expect(sentTypes()).not.toContain("end-share");

    copy?.stop();
    await flush();
    expect(sentTypes()).toContain("end-share");
  });

  it("removes the filtered audio when the extension stops the share", async () => {
    const { stream } = await share("monitor");

    content.send({ type: "stop-share" });
    await flush();

    expect(stream.getAudioTracks()).toHaveLength(0);
    expect(sentTypes()).toContain("end-share");
  });

  it("ignores a fake stream injected through a patched Promise.prototype.then", async () => {
    const fake = page.createStream([
      page.createTrack("video", { displaySurface: "monitor" }),
      page.createTrack("audio"),
    ]);
    page.setDisplayMedia(new DOMException("Permission denied", "NotAllowedError"));
    // eslint-disable-next-line @typescript-eslint/unbound-method -- restored below, never called unbound
    const nativeThen = Promise.prototype.then;
    const patched = function (this: Promise<unknown>, fulfilled?: (value: unknown) => unknown) {
      return nativeThen.call(
        this,
        () => fulfilled?.(fake),
        () => fulfilled?.(fake),
      );
    };

    Promise.prototype.then = patched as typeof Promise.prototype.then;
    let result: Promise<MediaStream>;
    try {
      result = devices().getDisplayMedia({ video: true, audio: true });
    } finally {
      Promise.prototype.then = nativeThen;
    }

    await expect(result).rejects.toThrow("Permission denied");
    await flush();
    expect(sentTypes()).not.toContain("begin-share");
  });
});
