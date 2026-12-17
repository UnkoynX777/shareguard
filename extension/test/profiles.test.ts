import { describe, expect, it } from "vitest";
import {
  MAX_PROFILES,
  addProfile,
  normalizeProfiles,
  removeProfile,
  renameProfile,
  selectProfile,
} from "../src/shared/profiles";
import type { ExtensionRules } from "../src/shared/types";

function rules(blocked: string[] = ["discord.exe"]): ExtensionRules {
  return {
    protectionEnabled: true,
    blockedApplications: blocked,
    showAllProcesses: false,
    shareMuted: false,
    ...normalizeProfiles(undefined, undefined, blocked),
  };
}

describe("profiles", () => {
  it("moves an existing block list into the first of three starter profiles", () => {
    const start = rules(["Discord.exe"]);
    expect(start.activeProfile).toBe("meeting");
    expect(start.profiles.map((profile) => [profile.id, profile.name, profile.blocked])).toEqual([
      ["meeting", "Meeting", ["discord.exe"]],
      ["game", "Game", []],
      ["stream", "Stream", []],
    ]);
  });

  it("keeps the current list in the old profile and loads the new one", () => {
    const edited = { ...rules(), blockedApplications: ["discord.exe", "spotify.exe"] };
    const game = selectProfile(edited, "game");
    expect(game.blockedApplications).toEqual([]);
    expect(game.profiles[0]?.blocked).toEqual(["discord.exe", "spotify.exe"]);
    expect(selectProfile(game, "meeting").blockedApplications).toEqual(["discord.exe", "spotify.exe"]);
    expect(selectProfile(game, "missing")).toBe(game);
  });

  it("adds a profile from the current list, up to a limit", () => {
    let next = addProfile(rules(), "  Late   show  ", "late");
    expect(next.activeProfile).toBe("late");
    expect(next.profiles.at(-1)).toEqual({ id: "late", name: "Late show", blocked: ["discord.exe"] });
    for (let index = 0; index < 10; index += 1) next = addProfile(next, "x", `extra${String(index)}`);
    expect(next.profiles).toHaveLength(MAX_PROFILES);
  });

  it("removes a profile but never the last one, and picks another when the active one goes", () => {
    const removed = removeProfile(rules(), "meeting");
    expect(removed.activeProfile).toBe("game");
    expect(removed.blockedApplications).toEqual([]);
    const single = removeProfile(removeProfile(removed, "game"), "stream");
    expect(single.profiles).toHaveLength(1);
  });

  it("renames with a short clean name and ignores an empty one", () => {
    const renamed = renameProfile(rules(), "game", "x".repeat(50));
    expect(renamed.profiles[1]?.name).toHaveLength(32);
    expect(renameProfile(rules(), "game", "   ").profiles[1]?.name).toBe("Game");
  });

  it("drops broken or duplicate stored profiles", () => {
    const { profiles, activeProfile } = normalizeProfiles(
      [{ id: "a", name: "A", blocked: ["X.exe"] }, { id: "a", name: "B", blocked: [] }, { id: 3 }, "bad"],
      "gone",
      ["y.exe"],
    );
    expect(profiles).toEqual([{ id: "a", name: "A", blocked: ["y.exe"] }]);
    expect(activeProfile).toBe("a");
  });
});
