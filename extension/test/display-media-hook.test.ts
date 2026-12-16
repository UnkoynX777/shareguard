import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStream, FakeTrack, flush, installPageEnvironment, type PageEnvironment } from "./support/page-environment";

let page: PageEnvironment;

async function shareScreen(surface: DisplayCaptureSurfaceType): Promise<{ stream: FakeStream; original: FakeTrack }> {
  const original = new FakeTrack("audio");
  page.displayMediaResult = new FakeStream([new FakeTrack("video", { displaySurface: surface }), original]);
  const devices = (globalThis as unknown as { navigator: { mediaDevices: MediaDevices } }).navigator.mediaDevices;
  const stream = (await devices.getDisplayMedia({ video: true, audio: true })) as unknown as FakeStream;
  await flush();
  return { stream, original };
}

beforeEach(async () => {
  vi.resetModules();
  page = installPageEnvironment({ answerExtension: true });
  await import("../src/page/display-media-hook");
  await flush();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("display media hook", () => {
  it("replaces the system audio of a monitor share with the filtered track", async () => {
    const { stream, original } = await shareScreen("monitor");

    expect(page.sent.map((message) => message.type)).toContain("begin-share");
    expect(stream.getAudioTracks()).toHaveLength(1);
    expect(stream.getAudioTracks()[0]).not.toBe(original);
    expect(original.readyState).toBe("ended");
  });

  it("ends the share when the source ends the protected track", async () => {
    const { stream } = await shareScreen("monitor");
    const [protectedTrack] = stream.getAudioTracks();

    protectedTrack?.endBySource();
    await flush();

    expect(page.sent.map((message) => message.type)).toContain("end-share");
  });

  it.fails("P1: keeps the tab's own audio when a browser tab is shared", async () => {
    const { stream, original } = await shareScreen("browser");

    expect(stream.getAudioTracks()).toHaveLength(1);
    expect(stream.getAudioTracks()[0]).toBe(original);
    expect(page.sent.map((message) => message.type)).not.toContain("begin-share");
  });

  it.fails("L1: ends the share when the site calls stop() on the protected track", async () => {
    const { stream } = await shareScreen("monitor");
    const [protectedTrack] = stream.getAudioTracks();

    protectedTrack?.stop();
    await flush();

    expect(page.sent.map((message) => message.type)).toContain("end-share");
  });
});
