import { t } from "./i18n";
import type { ExtensionRules, Profile } from "./types";

export const MAX_PROFILES = 8;
export const MAX_PROFILE_NAME = 32;

export function defaultProfiles(blocked: readonly string[]): Profile[] {
  return [
    { id: "meeting", name: t("profileMeeting"), blocked: [...blocked] },
    { id: "game", name: t("profileGame"), blocked: [] },
    { id: "stream", name: t("profileStream"), blocked: [] },
  ];
}

function cleanName(name: string, fallback: string): string {
  const trimmed = name.trim().replace(/\s+/g, " ").slice(0, MAX_PROFILE_NAME);
  return trimmed || fallback;
}

function readProfile(value: unknown): Profile | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id || typeof record.name !== "string") return null;
  if (!Array.isArray(record.blocked) || !record.blocked.every((item) => typeof item === "string")) return null;
  return { id: record.id, name: cleanName(record.name, record.id), blocked: record.blocked };
}

export function normalizeProfiles(
  value: unknown,
  activeProfile: unknown,
  blocked: readonly string[],
): { profiles: Profile[]; activeProfile: string } {
  const seen = new Set<string>();
  const profiles: Profile[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const profile = readProfile(item);
    if (!profile || seen.has(profile.id) || profiles.length === MAX_PROFILES) continue;
    seen.add(profile.id);
    profiles.push(profile);
  }
  if (profiles.length === 0) profiles.push(...defaultProfiles(blocked));
  const active =
    typeof activeProfile === "string" && seen.has(activeProfile) ? activeProfile : (profiles[0]?.id ?? "meeting");
  const normalized = [...new Set(blocked.map((name) => name.toLowerCase()))];
  return {
    profiles: profiles.map((profile) =>
      profile.id === active
        ? { ...profile, blocked: normalized }
        : { ...profile, blocked: [...new Set(profile.blocked.map((name) => name.toLowerCase()))] },
    ),
    activeProfile: active,
  };
}

export function activeProfile(rules: ExtensionRules): Profile | undefined {
  return rules.profiles.find((profile) => profile.id === rules.activeProfile);
}

export function selectProfile(rules: ExtensionRules, id: string): ExtensionRules {
  const synced = rules.profiles.map((profile) =>
    profile.id === rules.activeProfile ? { ...profile, blocked: [...rules.blockedApplications] } : profile,
  );
  const next = synced.find((profile) => profile.id === id);
  if (!next) return rules;
  return { ...rules, profiles: synced, activeProfile: id, blockedApplications: [...next.blocked] };
}

export function addProfile(rules: ExtensionRules, name: string, id = `p${Date.now().toString(36)}`): ExtensionRules {
  if (rules.profiles.length >= MAX_PROFILES) return rules;
  const profile: Profile = {
    id,
    name: cleanName(name, t("optionsProfileNew")),
    blocked: [...rules.blockedApplications],
  };
  return selectProfile({ ...rules, profiles: [...rules.profiles, profile] }, id);
}

export function renameProfile(rules: ExtensionRules, id: string, name: string): ExtensionRules {
  return {
    ...rules,
    profiles: rules.profiles.map((profile) =>
      profile.id === id ? { ...profile, name: cleanName(name, profile.name) } : profile,
    ),
  };
}

export function removeProfile(rules: ExtensionRules, id: string): ExtensionRules {
  if (rules.profiles.length <= 1) return rules;
  const remaining = rules.profiles.filter((profile) => profile.id !== id);
  if (rules.activeProfile !== id) return { ...rules, profiles: remaining };
  const first = remaining[0];
  if (!first) return rules;
  return { ...rules, profiles: remaining, activeProfile: first.id, blockedApplications: [...first.blocked] };
}
