import { describe, expect, it } from "vitest";
import { invokeDisplayMedia, shouldReplaceAudio } from "../src/page/share-decision";

type GetDisplayMedia = (this: MediaDevices, constraints?: DisplayMediaStreamOptions) => Promise<MediaStream>;

describe("display media contract", () => {
  it("replaces audio only when protection is on and the stream has audio", () => {
    expect(shouldReplaceAudio(true, 1)).toBe(true);
    expect(shouldReplaceAudio(true, 0)).toBe(false);
    expect(shouldReplaceAudio(false, 2)).toBe(false);
  });

  it("calls getDisplayMedia once with the original receiver and constraints", async () => {
    const calls: { receiver: unknown; constraints: DisplayMediaStreamOptions | undefined }[] = [];
    const device = {} as MediaDevices;
    const stream = {} as MediaStream;
    const original: GetDisplayMedia = function (this: MediaDevices, constraints) {
      calls.push({ receiver: this, constraints });
      return Promise.resolve(stream);
    };

    const result = await invokeDisplayMedia(original, device, { video: true, audio: true });

    expect(calls).toEqual([{ receiver: device, constraints: { video: true, audio: true } }]);
    expect(result).toBe(stream);
  });

  it("propagates picker cancellation unchanged", async () => {
    const error = new DOMException("denied", "NotAllowedError");
    const original: GetDisplayMedia = () => Promise.reject(error);

    await expect(invokeDisplayMedia(original, {} as MediaDevices, undefined)).rejects.toBe(error);
  });
});
