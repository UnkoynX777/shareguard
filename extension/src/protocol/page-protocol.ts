export const PAGE_REQUEST = {
  beginShare: "begin-share",
  endShare: "end-share",
  protectFailed: "protect-failed",
  heartbeat: "heartbeat",
  stats: "stats",
} as const;

const PAGE_REQUESTS = new Set<string>(Object.values(PAGE_REQUEST));

export function isPageRequest(type: string): boolean {
  return PAGE_REQUESTS.has(type);
}

export const PAGE_EVENT = {
  shareReady: "share-ready",
  shareFailed: "share-failed",
  shareSkipped: "share-skipped",
  audio: "audio",
  captureError: "capture-error",
  stopShare: "stop-share",
} as const;
