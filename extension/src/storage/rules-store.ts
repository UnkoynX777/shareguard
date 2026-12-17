import { normalizeProfiles } from "../shared/profiles";
import type { ExtensionRules } from "../shared/types";
import { browserAdapter } from "../platform/browser/adapters";

const STORAGE_KEY = "shareguardRules";

function isRules(value: unknown): value is ExtensionRules {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.protectionEnabled === "boolean" &&
    Array.isArray(record.blockedApplications) &&
    record.blockedApplications.every((item) => typeof item === "string") &&
    typeof record.showAllProcesses === "boolean"
  );
}

export function defaultRules(): ExtensionRules {
  return {
    protectionEnabled: true,
    blockedApplications: [],
    showAllProcesses: false,
    shareMuted: false,
    ...normalizeProfiles([], undefined, []),
  };
}

export async function loadRules(): Promise<ExtensionRules> {
  const value = await browserAdapter().getStorage(STORAGE_KEY);
  if (!isRules(value)) {
    const rules = defaultRules();
    await browserAdapter().setStorage(STORAGE_KEY, rules);
    return rules;
  }
  const extra = value as { shareMuted?: unknown; profiles?: unknown; activeProfile?: unknown };
  const blockedApplications = [...new Set(value.blockedApplications.map((name) => name.toLowerCase()))];
  return {
    protectionEnabled: value.protectionEnabled,
    blockedApplications,
    showAllProcesses: value.showAllProcesses,
    shareMuted: extra.shareMuted === true,
    ...normalizeProfiles(extra.profiles, extra.activeProfile, blockedApplications),
  };
}

export async function saveRules(rules: ExtensionRules): Promise<void> {
  await browserAdapter().setStorage(STORAGE_KEY, rules);
}
