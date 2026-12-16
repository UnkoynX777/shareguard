import { describe, expect, it } from "vitest";
import { shouldReplaceAudio } from "../src/page/share-decision";

describe("share decision", () => {
  it("replaces system audio from a screen or window share", () => {
    expect(shouldReplaceAudio(true, 1, "monitor")).toBe(true);
    expect(shouldReplaceAudio(true, 1, "window")).toBe(true);
  });

  it("replaces audio when the browser does not report a surface", () => {
    expect(shouldReplaceAudio(true, 1, undefined)).toBe(true);
  });

  it("keeps a tab's own audio", () => {
    expect(shouldReplaceAudio(true, 1, "browser")).toBe(false);
  });

  it("does nothing without audio or with protection off", () => {
    expect(shouldReplaceAudio(true, 0, "monitor")).toBe(false);
    expect(shouldReplaceAudio(false, 1, "monitor")).toBe(false);
  });
});
