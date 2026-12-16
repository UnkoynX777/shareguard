import { beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_CHANNEL } from "../src/shared/constants";
import { flush, installPageEnvironment, type PageEnvironment } from "./support/page-environment";

const toBackground: unknown[] = [];

vi.mock("../src/platform/browser/adapters", () => ({
  browserAdapter: () => ({
    connect: (name: string) => ({
      name,
      postMessage: (message: unknown) => toBackground.push(message),
      disconnect: () => undefined,
      onMessage: { addListener: () => undefined },
      onDisconnect: { addListener: () => undefined },
    }),
  }),
}));

let page: PageEnvironment;

beforeEach(async () => {
  vi.resetModules();
  toBackground.length = 0;
  page = installPageEnvironment({ answerExtension: false });
  await import("../src/content/content-script");
});

describe("content bridge", () => {
  it("forwards a share request from the page hook", async () => {
    page.window.postMessage({ channel: PAGE_CHANNEL, direction: "page", type: "get-enabled", requestId: 1 });
    await flush();

    expect(toBackground).toContainEqual(expect.objectContaining({ type: "get-enabled" }));
  });

  it.fails("S1: ignores begin-share posted by a page script without a screen share", async () => {
    page.window.postMessage({ channel: PAGE_CHANNEL, direction: "page", type: "begin-share", requestId: 7 });
    await flush();

    expect(toBackground).not.toContainEqual(expect.objectContaining({ type: "begin-share" }));
  });
});
