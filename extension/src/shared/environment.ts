import type { Capabilities } from "../protocol/generated";
import { t } from "./i18n";

export function environmentNotices(capabilities: Capabilities): string[] {
  const notices: string[] = [];
  if (!capabilities.processLoopback) notices.push(t("noticeLegacyWindows", capabilities.windowsBuild));
  if (!capabilities.outputDevice) notices.push(t("noticeNoOutputDevice"));
  if (capabilities.remoteSession) notices.push(t("noticeRemoteSession"));
  return notices;
}

export function browserNotices(family: "chromium" | "firefox"): string[] {
  return family === "firefox" ? [t("noticeFirefoxNoAudio")] : [];
}
