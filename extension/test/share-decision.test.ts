import { describe, expect, it } from "vitest";
import { shouldReplaceAudio } from "../src/page/share-decision";

describe("share decision", () => {
  it("routes system audio from a screen or window share through the pipeline", () => {
    expect(shouldReplaceAudio(1, "monitor")).toBe(true);
    expect(shouldReplaceAudio(1, "window")).toBe(true);
  });

  it("routes audio when the browser does not report a surface", () => {
    expect(shouldReplaceAudio(1, undefined)).toBe(true);
  });

  it("keeps a tab's own audio", () => {
    expect(shouldReplaceAudio(1, "browser")).toBe(false);
  });

  it("does nothing without audio", () => {
    expect(shouldReplaceAudio(0, "monitor")).toBe(false);
  });
});
