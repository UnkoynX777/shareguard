import { PAGE_EVENT, PAGE_REQUEST, isPageRequest } from "../protocol/page-protocol";
import type { ExtensionPort } from "../platform/browser/BrowserAdapter";
import { retryWithin, type RetryOptions } from "../shared/retry";

export const RESUME_BUDGET_MS = 8000;

export interface BridgeMessage {
  type?: string;
  requestId?: number;
  data?: string;
  sequence?: number;
  [key: string]: unknown;
}

export type PagePoster = (message: Record<string, unknown>, transfer?: Transferable[]) => void;

type Retry = (attempt: () => Promise<void>, options: RetryOptions) => Promise<boolean>;

function decodeBase64(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

export class BackgroundRelay {
  private background: ExtensionPort | null = null;
  private sessions = 0;
  private resuming: Promise<void> | null = null;
  private nextResumeId = -1;
  private readonly replies = new Map<number, { resolve: (message: BridgeMessage) => void; reject: () => void }>();

  constructor(
    private readonly connect: () => ExtensionPort,
    private readonly toPage: PagePoster,
    private readonly retry: Retry = retryWithin,
  ) {}

  activeSessions(): number {
    return this.sessions;
  }

  fromPage(data: BridgeMessage): void {
    if (!data.type || !isPageRequest(data.type)) return;
    if (data.type === PAGE_REQUEST.endShare) this.sessions = Math.max(0, this.sessions - 1);
    try {
      this.ensureBackground().postMessage(data);
    } catch {
      this.lost();
      return;
    }
    if (data.type === PAGE_REQUEST.endShare) this.releaseIfIdle(PAGE_REQUEST.endShare);
  }

  private ensureBackground(): ExtensionPort {
    if (this.background) return this.background;
    const port = this.connect();
    port.onMessage.addListener((message: unknown) => {
      if (!message || typeof message !== "object") return;
      this.fromBackground(message as BridgeMessage);
    });
    port.onDisconnect.addListener(() => {
      if (this.background !== port) return;
      this.background = null;
      for (const reply of this.replies.values()) reply.reject();
      this.replies.clear();
      if (this.sessions > 0) void this.resume();
    });
    this.background = port;
    return port;
  }

  private fromBackground(message: BridgeMessage): void {
    if (typeof message.requestId === "number" && message.requestId < 0) {
      this.replies.get(message.requestId)?.resolve(message);
      return;
    }
    if (message.type === PAGE_EVENT.audio) {
      if (this.sessions <= 0 || typeof message.data !== "string") return;
      const pcm = decodeBase64(message.data);
      this.toPage({ type: PAGE_EVENT.audio, pcm, sequence: message.sequence ?? 0 }, [pcm]);
      return;
    }
    if (message.type === PAGE_EVENT.shareReady) this.sessions += 1;
    this.toPage(message);
    this.releaseIfIdle(message.type);
  }

  private releaseIfIdle(messageType: string | undefined): void {
    const idle =
      messageType === PAGE_EVENT.enabled ||
      messageType === PAGE_REQUEST.endShare ||
      messageType === PAGE_EVENT.shareFailed ||
      messageType === "share-skipped";
    if (this.sessions === 0 && idle && !this.resuming) {
      const port = this.background;
      this.background = null;
      port?.disconnect();
    }
  }

  private request(port: ExtensionPort, message: BridgeMessage): Promise<BridgeMessage> {
    const requestId = this.nextResumeId--;
    return new Promise((resolve, reject) => {
      this.replies.set(requestId, {
        resolve: (reply) => {
          this.replies.delete(requestId);
          resolve(reply);
        },
        reject: () => {
          this.replies.delete(requestId);
          reject(new Error("background disconnected"));
        },
      });
      port.postMessage({ ...message, requestId });
    });
  }

  private resume(): Promise<void> {
    this.resuming ??= this.retry(
      async () => {
        const reply = await this.request(this.ensureBackground(), { type: "resume-share", sessions: this.sessions });
        if (reply.type !== "share-resumed") throw new Error("resume refused");
      },
      { budgetMs: RESUME_BUDGET_MS, cancelled: () => this.sessions === 0 },
    ).then((resumed) => {
      this.resuming = null;
      if (!resumed) this.lost();
      else if (this.sessions === 0) this.releaseIfIdle(PAGE_REQUEST.endShare);
    });
    return this.resuming;
  }

  private lost(): void {
    if (this.sessions === 0) return;
    this.sessions = 0;
    this.toPage({ type: PAGE_EVENT.captureError });
  }
}
