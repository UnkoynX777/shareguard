import { describe, expect, it } from "vitest";
import { AppExtras } from "../src/background/app-extras";
import type { GetAppIconsMessage, SetLevelMetersMessage } from "../src/protocol/generated";

function setup(protocol = 4) {
  const sent: (GetAppIconsMessage | SetLevelMetersMessage)[] = [];
  const posted: Record<string, unknown>[] = [];
  const extras = new AppExtras(
    (message) => sent.push(message),
    (message) => posted.push(message),
  );
  extras.reset(protocol);
  return { extras, sent, posted };
}

describe("app icons and levels", () => {
  it("asks nothing of a helper that predates them", () => {
    const { extras, sent } = setup(3);
    extras.requestIcons(["spotify.exe"]);
    extras.setMetering(true);
    expect(sent).toEqual([]);
  });

  it("requests each missing icon once, in batches the helper accepts", () => {
    const { extras, sent } = setup();
    const ids = Array.from({ length: 40 }, (_, index) => `app${String(index)}.exe`);
    extras.requestIcons(ids);
    extras.requestIcons(ids);
    expect(sent.map((message) => (message.type === "GET_APP_ICONS" ? message.ids.length : 0))).toEqual([32, 8]);
  });

  it("keeps icons as data URLs and does not ask again for an application without one", () => {
    const { extras, sent, posted } = setup();
    extras.requestIcons(["spotify.exe", "silent.exe"]);
    extras.receiveIcons([
      { id: "spotify.exe", png: "iVBORw==" },
      { id: "silent.exe", png: "" },
    ]);
    expect(posted).toEqual([{ type: "icons", icons: { "spotify.exe": "data:image/png;base64,iVBORw==" } }]);
    extras.requestIcons(["spotify.exe", "silent.exe"]);
    expect(sent).toHaveLength(1);
    expect(extras.iconSnapshot()).toEqual({ "spotify.exe": "data:image/png;base64,iVBORw==" });
  });

  it("switches metering only on a change and clears levels when it stops", () => {
    const { extras, sent, posted } = setup();
    extras.setMetering(true);
    extras.setMetering(true);
    extras.receiveLevels([{ id: "spotify.exe", level: 40 }]);
    extras.setMetering(false);
    expect(sent).toEqual([
      { type: "SET_LEVEL_METERS", enabled: true },
      { type: "SET_LEVEL_METERS", enabled: false },
    ]);
    expect(posted.at(-1)).toEqual({ type: "levels", levels: {} });
  });
});
