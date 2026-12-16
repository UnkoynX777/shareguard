import { describe, expect, it } from "vitest";
import english from "../public/_locales/en/messages.json";
import portuguese from "../public/_locales/pt_BR/messages.json";
import { format, t } from "../src/shared/i18n";
import { helperErrorText } from "../src/shared/errors";
import { policyMessage } from "../src/protocol/native-protocol";
import { blockedSummary, diagnosticFacts, sections, statusView } from "../src/ui/presentation";
import type { ExtensionRules, PopupSnapshot, ProcessView, ShareStatus } from "../src/shared/types";
import { createStatus } from "../src/state/extension-state";

const rules: ExtensionRules = {
  protectionEnabled: true,
  blockedApplications: ["discord.exe", "teams.exe"],
  showAllProcesses: false,
  shareMuted: false,
  profiles: [],
  activeProfile: "meeting",
};

function app(id: string, audioActive: boolean): ProcessView {
  return { id, rootPid: 1, name: id.replace(".exe", ""), executable: id, audioActive, processCount: 1 };
}

function sharingStatus(): ShareStatus {
  const status = createStatus(rules, true, false);
  status.sharing = true;
  status.shares = [{ origin: "https://meet.example", tabId: 2 }];
  return status;
}

describe("translations", () => {
  it("has every English message in Portuguese with the same placeholders", () => {
    const englishCatalog = english as Record<string, { message: string; placeholders?: Record<string, unknown> }>;
    const portugueseCatalog = portuguese as Record<string, { message: string; placeholders?: Record<string, unknown> }>;
    expect(Object.keys(portugueseCatalog).sort()).toEqual(Object.keys(englishCatalog).sort());
    for (const [key, entry] of Object.entries(englishCatalog)) {
      const translated = portugueseCatalog[key];
      expect(translated?.message, key).toBeTruthy();
      expect(Object.keys(translated?.placeholders ?? {}).sort(), key).toEqual(
        Object.keys(entry.placeholders ?? {}).sort(),
      );
    }
  });

  it("falls back to English and fills placeholders without a browser", () => {
    expect(t("statusBlockedMany", 3)).toBe("3 apps blocked");
    expect(
      format({ message: "$A$ and $B$", placeholders: { a: { content: "$2" }, b: { content: "$1" } } }, ["x", "y"]),
    ).toBe("y and x");
  });

  it("explains helper errors in the user's words", () => {
    expect(helperErrorText("NO_AUDIO_DEVICE", "raw")).toBe(t("errorNoAudioDevice"));
    expect(helperErrorText("SOMETHING_NEW", "")).toBe(t("errorShareUnprotected"));
  });
});

describe("popup presentation", () => {
  it("groups playing, blocked and other applications and keeps closed blocked ones", () => {
    const grouped = sections(
      [app("spotify.exe", true), app("discord.exe", false), app("code.exe", false)],
      rules.blockedApplications,
      "",
    );
    expect(grouped.playing.map((item) => item.id)).toEqual(["spotify.exe"]);
    expect(grouped.blocked.map((item) => item.id)).toEqual(["discord.exe", "teams.exe"]);
    expect(grouped.others.map((item) => item.id)).toEqual(["code.exe"]);
  });

  it("filters every section by the search text", () => {
    const grouped = sections([app("spotify.exe", true), app("code.exe", false)], rules.blockedApplications, "TEA");
    expect([...grouped.playing, ...grouped.blocked, ...grouped.others].map((item) => item.id)).toEqual(["teams.exe"]);
  });

  it("puts a muted share and a missing helper ahead of everything else", () => {
    expect(statusView({ ...rules, shareMuted: true }, sharingStatus()).title).toBe(t("statusMuted"));
    const missing = createStatus(rules, false, false);
    missing.problem = "helper-missing";
    expect(statusView(rules, missing).tone).toBe("danger");
    expect(statusView(rules, sharingStatus()).detail).toBe(
      `${blockedSummary(2)} · ${t("statusSharingOn", "meet.example")}`,
    );
    expect(statusView({ ...rules, protectionEnabled: false }, sharingStatus()).tone).toBe("off");
  });

  it("builds diagnostics with no application names", () => {
    const state: PopupSnapshot = { rules, processes: [app("spotify.exe", true)], status: sharingStatus() };
    const text = diagnosticFacts(state, "0.3.2")
      .map(([, value]) => value)
      .join(" ");
    expect(text).not.toMatch(/discord|teams|spotify/i);
    expect(text).toContain("0.3.2");
  });
});

describe("mute", () => {
  it("asks the helper to silence the share only while muted", () => {
    expect(policyMessage({ ...rules, shareMuted: true }, 4).muteAll).toBe(true);
    expect("muteAll" in policyMessage(rules, 4)).toBe(false);
  });
});
