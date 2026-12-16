import type { ExtensionRules, PopupSnapshot, ProcessView, ShareStatus } from "../shared/types";
import { t, uiLanguage, type MessageKey } from "../shared/i18n";

export type Tone = "off" | "ok" | "warning" | "danger" | "loading";

export interface StatusView {
  tone: Tone;
  title: string;
  detail: string;
}

export const RELEASES_URL = "https://github.com/UnkoynX777/shareguard/releases/latest";

export function guideUrl(page: "INSTALLATION" | "TROUBLESHOOTING"): string {
  const suffix = uiLanguage().toLowerCase().startsWith("pt") ? ".pt-BR.md" : ".md";
  return `https://github.com/UnkoynX777/shareguard/blob/main/docs/${page}${suffix}`;
}

export function siteName(origin: string): string {
  try {
    return new URL(origin).host || t("unknownSite");
  } catch {
    return t("unknownSite");
  }
}

export function blockedSummary(count: number): string {
  if (count === 0) return t("statusBlockedNone");
  if (count === 1) return t("statusBlockedOne");
  return t("statusBlockedMany", count);
}

export function sharingSummary(status: ShareStatus): string {
  const sites = [...new Set(status.shares.map((share) => siteName(share.origin)))];
  if (!status.sharing || sites.length === 0) return t("statusNotSharing");
  if (sites.length === 1) return t("statusSharingOn", sites[0] ?? "");
  return t("statusSharingSeveral", sites.length);
}

export function statusView(rules: ExtensionRules, status: ShareStatus): StatusView {
  if (status.problem === "helper-missing" || status.problem === "helper-outdated") {
    return { tone: "danger", title: t("statusHelperMissing"), detail: "" };
  }
  if (status.reconnecting) return { tone: "warning", title: t("statusReconnecting"), detail: sharingSummary(status) };
  if (rules.shareMuted && status.sharing) {
    return { tone: "danger", title: t("statusMuted"), detail: t("mutedDetail") };
  }
  if (!rules.protectionEnabled) {
    return { tone: "off", title: t("statusOff"), detail: `${t("statusOffDetail")} · ${sharingSummary(status)}` };
  }
  const detail = status.applying
    ? t("statusApplying")
    : `${blockedSummary(rules.blockedApplications.length)} · ${sharingSummary(status)}`;
  return { tone: status.lastError ? "warning" : "ok", title: t("statusProtecting"), detail };
}

export function avatarHue(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 360;
}

export function displayName(app: ProcessView): string {
  const name = app.name || app.executable || app.id;
  return name.replace(/\.exe$/i, "");
}

export interface AppSections {
  playing: ProcessView[];
  blocked: ProcessView[];
  others: ProcessView[];
}

export function closedApp(id: string): ProcessView {
  return { id, rootPid: 0, name: id, executable: id, audioActive: false, processCount: 0 };
}

export function sections(processes: ProcessView[], blockedIds: readonly string[], query: string): AppSections {
  const blocked = new Set(blockedIds);
  const running = new Set(processes.map((process) => process.id));
  const needle = query.trim().toLowerCase();
  const match = (app: ProcessView) =>
    !needle || displayName(app).toLowerCase().includes(needle) || app.executable.toLowerCase().includes(needle);
  const byName = (a: ProcessView, b: ProcessView) => displayName(a).localeCompare(displayName(b));
  const playing = processes.filter((app) => app.audioActive && match(app)).sort(byName);
  const blockedApps = [
    ...processes.filter((app) => !app.audioActive && blocked.has(app.id)),
    ...blockedIds.filter((id) => !running.has(id)).map(closedApp),
  ]
    .filter(match)
    .sort(byName);
  const others = processes.filter((app) => !app.audioActive && !blocked.has(app.id) && match(app)).sort(byName);
  return { playing, blocked: blockedApps, others };
}

function yesNo(value: boolean | undefined): string {
  if (value === undefined) return t("valueUnknown");
  return value ? t("valueYes") : t("valueNo");
}

export function diagnosticFacts(state: PopupSnapshot, extensionVersion: string): [MessageKey, string][] {
  const { status, rules } = state;
  const capabilities = status.capabilities;
  return [
    ["diagExtension", extensionVersion],
    ["diagHelper", status.nativeVersion || t("valueUnknown")],
    ["diagWindows", capabilities ? String(capabilities.windowsBuild) : t("valueUnknown")],
    ["diagArchitecture", capabilities?.architecture || t("valueUnknown")],
    ["diagPerApp", yesNo(capabilities?.processLoopback)],
    ["diagRemote", yesNo(capabilities?.remoteSession)],
    ["diagOutput", yesNo(capabilities?.outputDevice)],
    ["diagStrategy", status.captureStrategy || t("valueUnknown")],
    ["diagBlockedCount", String(rules.blockedApplications.length)],
  ];
}
