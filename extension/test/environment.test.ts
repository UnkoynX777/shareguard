import { describe, expect, it } from "vitest";
import { browserNotices, environmentNotices } from "../src/shared/environment";
import type { Capabilities } from "../src/protocol/generated";

const modern: Capabilities = {
  processLoopback: true,
  deviceIndependentCapture: true,
  privacyGate: true,
  architecture: "x64",
  windowsBuild: 26100,
  remoteSession: false,
  outputDevice: true,
};

describe("environment notices", () => {
  it("says nothing on a supported desktop", () => {
    expect(environmentNotices(modern)).toEqual([]);
  });

  it("explains the silenced mode on builds without per-application capture", () => {
    const [notice] = environmentNotices({ ...modern, processLoopback: false, windowsBuild: 18363 });
    expect(notice).toContain("18363");
    expect(notice).toContain("silenced");
  });

  it("reports a missing output device and a remote session", () => {
    const notices = environmentNotices({ ...modern, outputDevice: false, remoteSession: true });
    expect(notices).toHaveLength(2);
    expect(notices[0]).toContain("output device");
    expect(notices[1]).toContain("Remote Desktop");
  });
});

describe("browser notices", () => {
  it("tells Firefox users that there is no shared audio to filter", () => {
    expect(browserNotices("chromium")).toEqual([]);
    expect(browserNotices("firefox")[0]).toContain("Firefox does not include system audio");
  });
});
