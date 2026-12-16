import type { Capabilities } from "../protocol/generated";

export function environmentNotices(capabilities: Capabilities): string[] {
  const notices: string[] = [];
  if (!capabilities.processLoopback) {
    notices.push(
      `Windows build ${capabilities.windowsBuild} cannot capture audio per application. While a blocked application is running the shared audio is silenced; otherwise all system audio is shared. Windows 10 version 2004 or later enables per-application filtering.`,
    );
  }
  if (!capabilities.outputDevice) {
    notices.push("No audio output device is active, so there is no system audio to share.");
  }
  if (capabilities.remoteSession) {
    notices.push(
      "This is a Remote Desktop session. ShareGuard can only share audio that Windows plays in this session; if Remote Desktop is set not to play audio here, the share is silent.",
    );
  }
  return notices;
}

export function browserNotices(family: "chromium" | "firefox"): string[] {
  if (family !== "firefox") return [];
  return [
    "Firefox does not include system audio in screen sharing yet, so ShareGuard has no audio to filter here. It starts filtering automatically once Firefox shares audio.",
  ];
}
