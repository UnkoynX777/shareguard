import { onExtensionMessage, postToExtension, type ExtensionMessage } from "./page-connection";
import { natives } from "./natives";
import { FAILURE_MESSAGE, SAMPLE_RATE } from "../shared/constants";
import { PAGE_EVENT, PAGE_REQUEST } from "../protocol/page-protocol";
import { PageAudioRuntime } from "./audio-runtime";
import { shouldReplaceAudio } from "./share-decision";

type GetDisplayMedia = (this: MediaDevices, constraints?: DisplayMediaStreamOptions) => Promise<MediaStream>;

interface Share {
  stream: MediaStream;
  audio: Set<MediaStreamTrack>;
  video: MediaStreamTrack[];
  ended: boolean;
}

const SHARE_CHECK_MS = 1000;

const runtime = new PageAudioRuntime();
const pending = new Map<number, (message: ExtensionMessage) => void>();
const shares = new Set<Share>();
const managed = new WeakMap<MediaStreamTrack, Share>();
let nextRequestId = 1;
let enabledCache: boolean | null = null;
let prepared: Promise<AudioContext> | null = null;
let checkTimer: number | null = null;
let wrapped: GetDisplayMedia | null = null;

function post(type: string, extra: Record<string, unknown> = {}): number {
  const requestId = nextRequestId++;
  postToExtension({ type, requestId, ...extra });
  return requestId;
}

function request(type: string, timeoutMs: number): Promise<ExtensionMessage> {
  const requestId = post(type);
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(requestId);
      reject(new Error("timeout"));
    }, timeoutMs);
    pending.set(requestId, (message) => {
      window.clearTimeout(timer);
      pending.delete(requestId);
      resolve(message);
    });
  });
}

function stripAudio(stream: MediaStream): void {
  for (const track of natives.audioTracks(stream)) {
    natives.removeTrack(stream, track);
    natives.stop(track);
  }
}

function prepareContext(): Promise<AudioContext> {
  if (!prepared) {
    const context = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 0.15 });
    prepared = context
      .resume()
      .then(() => context)
      .catch(() => context);
  }
  return prepared;
}

async function discardPrepared(): Promise<void> {
  const pendingContext = prepared;
  prepared = null;
  if (!pendingContext || shares.size > 0) return;
  const context = await pendingContext.catch(() => null);
  if (context && shares.size === 0) await context.close().catch(() => undefined);
}

function endShare(share: Share): void {
  if (share.ended) return;
  share.ended = true;
  shares.delete(share);
  for (const track of share.audio) natives.stop(track);
  runtime.release();
  post(PAGE_REQUEST.endShare);
  if (shares.size === 0) {
    prepared = null;
    if (checkTimer !== null) window.clearInterval(checkTimer);
    checkTimer = null;
  }
}

function checkShare(share: Share): void {
  const audioLive = [...share.audio].some((track) => natives.isLive(track));
  const videoLive = share.video.length === 0 || share.video.some((track) => natives.isLive(track));
  if (!audioLive || !videoLive) endShare(share);
}

function checkShares(): void {
  for (const share of [...shares]) checkShare(share);
  if (shares.size > 0) post(PAGE_REQUEST.heartbeat);
}

function adopt(share: Share, track: MediaStreamTrack): void {
  managed.set(track, share);
  natives.onEnded(track, () => {
    checkShare(share);
  });
}

function watchShare(stream: MediaStream, track: MediaStreamTrack): void {
  const share: Share = { stream, audio: new Set([track]), video: natives.videoTracks(stream), ended: false };
  shares.add(share);
  adopt(share, track);
  for (const video of share.video) adopt(share, video);
  checkTimer ??= window.setInterval(checkShares, SHARE_CHECK_MS);
}

async function protect(stream: MediaStream, contextPromise: Promise<AudioContext>): Promise<MediaStream> {
  const enabledMessage = await request(PAGE_REQUEST.getEnabled, 1500).catch(() => null);
  const enabled = enabledMessage ? enabledMessage.enabled !== false : enabledCache !== false;
  enabledCache = enabled;
  const [video] = natives.videoTracks(stream);
  const surface = video ? natives.settings(video).displaySurface : undefined;
  if (!shouldReplaceAudio(enabled, natives.audioTracks(stream).length, surface)) {
    await discardPrepared();
    return stream;
  }

  const started = await request(PAGE_REQUEST.beginShare, 16000).catch(() => null);
  if (started?.type === "share-skipped") {
    await discardPrepared();
    return stream;
  }
  if (started?.type !== PAGE_EVENT.shareReady) {
    await discardPrepared();
    stripAudio(stream);
    return stream;
  }

  try {
    if (!runtime.isActive()) {
      const context = await contextPromise;
      await runtime.attach(context);
      prepared = null;
    } else {
      await discardPrepared();
    }
    const track = await runtime.createTrack();
    stripAudio(stream);
    natives.addTrack(stream, track);
    watchShare(stream, track);
    return stream;
  } catch {
    post(PAGE_REQUEST.endShare);
    await runtime.close();
    await discardPrepared();
    stripAudio(stream);
    post(PAGE_REQUEST.protectFailed, { message: FAILURE_MESSAGE });
    return stream;
  }
}

function stopAllShares(): void {
  for (const share of [...shares]) {
    stripAudio(share.stream);
    endShare(share);
  }
}

function patchTrackLifecycle(): void {
  const prototype = MediaStreamTrack.prototype;
  prototype.stop = function (this: MediaStreamTrack) {
    natives.apply(natives.trackStop, this, []);
    const share = managed.get(this);
    if (share) checkShare(share);
  };
  prototype.clone = function (this: MediaStreamTrack) {
    const copy = natives.apply(natives.trackClone, this, []);
    const share = managed.get(this);
    if (share && !share.ended) {
      if (copy.kind === "audio") share.audio.add(copy);
      else share.video.push(copy);
      adopt(share, copy);
    }
    return copy;
  };
}

function install(): void {
  const prototype = window.MediaDevices?.prototype;
  if (!prototype || typeof prototype.getDisplayMedia !== "function") return;
  const current: GetDisplayMedia = Reflect.get(prototype, "getDisplayMedia");
  if (current === wrapped) return;
  const original = current;
  const hook: GetDisplayMedia = function (constraints) {
    if (enabledCache === false) return natives.apply(original, this, [constraints]);
    const contextPromise = prepareContext();
    const result = natives.apply(original, this, [constraints]);
    return natives.then(
      result,
      (stream) => protect(stream, contextPromise),
      (error: unknown) => {
        void discardPrepared();
        throw error;
      },
    );
  };
  Object.defineProperty(hook, "name", { value: "getDisplayMedia" });
  wrapped = hook;
  prototype.getDisplayMedia = hook;
  const devices = navigator.mediaDevices;
  if (devices && devices.getDisplayMedia !== hook) {
    try {
      devices.getDisplayMedia = hook;
    } catch {
      return;
    }
  }
}

onExtensionMessage((message) => {
  if (message.type === PAGE_EVENT.audio && message.pcm instanceof ArrayBuffer && shares.size > 0) {
    runtime.pushPcm(message.pcm, message.sequence ?? 0);
    return;
  }
  if (message.type === PAGE_EVENT.captureError) {
    for (const share of shares) stripAudio(share.stream);
    return;
  }
  if (message.type === PAGE_EVENT.stopShare) {
    stopAllShares();
    return;
  }
  if (message.requestId != null) pending.get(message.requestId)?.(message);
});

patchTrackLifecycle();
install();
window.addEventListener("DOMContentLoaded", install, { once: true });
void request(PAGE_REQUEST.getEnabled, 1500)
  .then((message) => {
    enabledCache = message.enabled !== false;
  })
  .catch(() => undefined);
