import type { ExtensionPort } from "../platform/browser/BrowserAdapter";
import { browserAdapter } from "../platform/browser/adapters";
import { detectCapabilities } from "../platform/capabilities/detectCapabilities";
import { browserNotices, environmentNotices } from "../shared/environment";
import { helperErrorText } from "../shared/errors";
import { t } from "../shared/i18n";
import { normalizeProfiles } from "../shared/profiles";
import type { ActionState, ExtensionRules, PlaybackStats, PopupSnapshot, ShareStatus } from "../shared/types";
import { helloMessage, policyMessage, protocolOverlaps, snapshotRequest } from "../protocol/native-protocol";
import { PROTOCOL_VERSION } from "../protocol/generated";
import { defaultRules, loadRules, saveRules } from "../storage/rules-store";
import { retryWithin } from "../shared/retry";
import { createStatus } from "../state/extension-state";
import { AppExtras } from "./app-extras";
import { NativeConnection } from "./native-connection";
import { ProcessStore } from "./process-store";
import { SessionController } from "./session-controller";

const native = new NativeConnection();
const processes = new ProcessStore();
const extras = new AppExtras(
  (message) => {
    if (native.connected()) native.send(message);
  },
  (message) => {
    postToPopups(message);
  },
);
function freezeRules(next: ExtensionRules): ExtensionRules {
  const blockedApplications = [...new Set(next.blockedApplications.map((name) => name.toLowerCase()))];
  const { profiles, activeProfile } = normalizeProfiles(next.profiles, next.activeProfile, blockedApplications);
  return Object.freeze({
    protectionEnabled: next.protectionEnabled,
    blockedApplications: Object.freeze(blockedApplications),
    showAllProcesses: next.showAllProcesses,
    shareMuted: next.shareMuted === true,
    profiles: Object.freeze(
      profiles.map((profile) => Object.freeze({ ...profile, blocked: Object.freeze(profile.blocked) })),
    ),
    activeProfile,
  });
}

const MUTE_COMMAND = "mute-share";
let rules: ExtensionRules = freezeRules(defaultRules());
let status: ShareStatus = createStatus(rules, false, false);
let ready: Promise<void> | null = null;
let recovering: Promise<void> | null = null;
let rulesLoaded: Promise<void> = Promise.resolve();
let snapshotSeen = false;
let lastNotifyAt = 0;
let hostMessage = "";
let policyRevision = 0;
let seenPolicyRevision = 0;
const popups = new Set<ExtensionPort>();
const SWEEP_INTERVAL_MS = 15000;
let wasSharing = false;
let actionKey = "";

const session = new SessionController(native, () => {
  const sharing = session.sharing();
  status.sharing = sharing;
  status.capturing = session.isCapturing();
  status.lastError = session.error();
  if (wasSharing && !sharing && rules.shareMuted) void applyRules({ ...rules, shareMuted: false });
  wasSharing = sharing;
  publish();
});

function actionState(): ActionState {
  if (status.problem || (status.lastError && !status.reconnecting)) return "error";
  if (session.sharing()) return "sharing";
  return rules.protectionEnabled ? "on" : "off";
}

function updateAction(): void {
  const state = actionState();
  const key = `${state}:${String(rules.shareMuted)}`;
  if (key === actionKey) return;
  actionKey = key;
  const adapter = browserAdapter();
  void adapter
    .setIcon({ 16: `icons/action-${state}-16.png`, 32: `icons/action-${state}-32.png` })
    .catch(() => undefined);
  void adapter
    .setBadge(rules.shareMuted ? t("badgeMuted") : "", rules.shareMuted ? "#DC2626" : undefined)
    .catch(() => undefined);
}

native.addListener((message) => {
  if (message.type === "PROCESS_SNAPSHOT") {
    snapshotSeen = true;
    processes.replace(message.processes);
    requestVisibleIcons();
    publish();
  } else if (message.type === "PROCESS_DIFF") {
    processes.apply(message);
    requestVisibleIcons();
    publish();
  } else if (message.type === "APP_ICONS") {
    extras.receiveIcons(message.icons);
  } else if (message.type === "AUDIO_LEVELS") {
    extras.receiveLevels(message.levels);
  } else if (message.type === "AUDIO_POLICY_APPLIED") {
    const revision = message.revision ?? 0;
    if (revision > 0 && revision < seenPolicyRevision) {
      publish();
    } else {
      if (revision > seenPolicyRevision) seenPolicyRevision = revision;
      if (message.settled !== false) {
        status.captureStrategy = message.captureStrategy;
        status.blockedCount = message.blockedCount;
      }
      publish();
    }
  } else if (message.type === "ERROR") {
    status.lastError = helperErrorText(message.code, message.message);
    if (session.sharing()) notify(status.lastError);
    publish();
  } else if (message.type === "STATS") {
    status.helperStats = {
      captureStrategy: message.captureStrategy,
      sources: message.sources,
      capturedFramesPerSecond: message.capturedFramesPerSecond,
      sentFramesPerSecond: message.sentFramesPerSecond,
      queueMs: message.queueMs,
      underruns: message.underruns,
      jitterDrops: message.jitterDrops,
      transportDrops: message.transportDrops,
      discontinuities: message.discontinuities,
      timerResyncs: message.timerResyncs,
      gateCloses: message.gateCloses,
    };
    publish();
  } else if (message.type === "CAPTURE_STOPPED") {
    status.helperStats = null;
    status.playbackStats = null;
    publish();
  } else if (message.type === "CAPTURE_STARTED") {
    status.captureStrategy = message.captureStrategy;
    status.capturing = true;
    status.lastError = "";
    publish();
  }
});

native.onDisconnect((reason) => {
  ready = null;
  snapshotSeen = false;
  status.nativeConnected = false;
  status.capturing = false;
  session.nativeLost();
  const missing = /not found|forbidden|Access denied|invalid/i.test(reason);
  const message = hostMessage || (missing ? t("errorHelperMissing") : t("errorHelperStopped"));
  if (missing && !hostMessage) status.problem = "helper-missing";
  hostMessage = "";
  if (recovering) return;
  if (session.sharing() && !missing) {
    recover(message);
  } else {
    status.lastError = message;
    if (session.sharing()) {
      session.failClosed(message || t("errorShareUnprotected"));
      notify(message);
    }
  }
  publish();
});

function recover(reason: string): void {
  status.reconnecting = true;
  publish();
  recovering = retryWithin(
    async () => {
      await ensureReady();
      await session.resume();
    },
    { cancelled: () => !session.sharing() },
  ).then((recovered) => {
    recovering = null;
    status.reconnecting = false;
    if (!session.sharing()) {
      if (popups.size === 0) disconnectNative();
    } else if (recovered) {
      status.lastError = "";
    } else {
      ready = null;
      disconnectNative();
      session.failClosed(reason || t("errorShareUnprotected"));
      status.lastError = session.error();
      notify(status.lastError);
    }
    publish();
  });
}

function postToPopups(message: Record<string, unknown>): void {
  for (const port of popups) {
    try {
      port.postMessage(message);
    } catch {
      popups.delete(port);
    }
  }
}

function requestVisibleIcons(): void {
  if (popups.size > 0 && status.nativeConnected) extras.requestIcons(processes.list().map((item) => item.id));
}

function startPopupExtras(): void {
  if (!status.nativeConnected) return;
  extras.setMetering(popups.size > 0);
  requestVisibleIcons();
}

function disconnectNative(): void {
  extras.reset(0);
  ready = null;
  native.disconnect();
  session.nativeLost();
  status.nativeConnected = false;
}

function readPlaybackStats(value: unknown, origin: string): PlaybackStats | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const number = (key: string, limit: number): number | null => {
    const field = record[key];
    return typeof field === "number" && Number.isFinite(field) && Math.abs(field) <= limit ? field : null;
  };
  const bufferedMs = number("bufferedMs", 60000);
  const underruns = number("underruns", 1e9);
  const overruns = number("overruns", 1e9);
  const sequenceGaps = number("sequenceGaps", 1e9);
  const jitterMs = number("jitterMs", 60000);
  const ratePpm = number("ratePpm", 1e6);
  if (
    bufferedMs === null ||
    underruns === null ||
    overruns === null ||
    sequenceGaps === null ||
    jitterMs === null ||
    ratePpm === null
  ) {
    return null;
  }
  return { origin, bufferedMs, underruns, overruns, sequenceGaps, jitterMs, ratePpm };
}

function snapshot(): PopupSnapshot {
  status.nativeConnected = native.connected();
  status.protectionEnabled = rules.protectionEnabled;
  status.sharing = session.sharing();
  status.blockedCount = rules.blockedApplications.length;
  status.shares = session.activeShares();
  return { rules, processes: processes.list(), status };
}

function publish(): void {
  updateAction();
  const state = snapshot();
  for (const port of popups) port.postMessage({ type: "state", state });
}

function notify(message: string): void {
  const now = Date.now();
  if (now - lastNotifyAt < 5000) return;
  lastNotifyAt = now;
  void browserAdapter().notify("shareguard-protection", t("extName"), message || t("errorShareUnprotected"));
}

function versionNotice(nativeVersion: string, extensionVersion: string): string {
  return nativeVersion === extensionVersion ? "" : t("noticeVersionsDiffer", nativeVersion, extensionVersion);
}

async function handshake(): Promise<void> {
  await rulesLoaded;
  snapshotSeen = false;
  native.connect();
  const adapter = browserAdapter();
  native.send(helloMessage(adapter.family(), adapter.extensionVersion()));
  const ack = await session.waitFor((message) => message.type === "HELLO_ACK" || message.type === "ERROR", 8000);
  if (ack.type === "ERROR") {
    hostMessage = helperErrorText(ack.code, ack.message);
    if (ack.code === "PROTOCOL_VERSION_MISMATCH" || ack.code === "PROTOCOL_UNSUPPORTED")
      status.problem = "helper-outdated";
    status.lastError = hostMessage;
    native.disconnect();
    throw new Error(hostMessage);
  }
  if (ack.type !== "HELLO_ACK") throw new Error(t("errorShareUnprotected"));
  if (!protocolOverlaps(ack)) {
    hostMessage = t("errorProtocolUnsupported");
    status.problem = "helper-outdated";
    status.lastError = hostMessage;
    native.disconnect();
    throw new Error(hostMessage);
  }
  extras.reset(Math.min(ack.protocolVersion, PROTOCOL_VERSION));
  status.nativeVersion = ack.nativeVersion;
  status.capabilities = ack.capabilities;
  status.problem = "";
  status.notices = [
    versionNotice(ack.nativeVersion, adapter.extensionVersion()),
    ...environmentNotices(ack.capabilities),
    ...browserNotices(adapter.family()),
  ].filter(Boolean);
  if (!snapshotSeen) {
    await session.waitFor((message) => message.type === "PROCESS_SNAPSHOT" || message.type === "ERROR", 8000);
  }
  native.send(policyMessage(rules, ++policyRevision));
  const applied = await session.waitFor(
    (message) => message.type === "AUDIO_POLICY_APPLIED" || message.type === "ERROR",
    8000,
  );
  if (applied.type === "ERROR") throw new Error(helperErrorText(applied.code, applied.message));
  status.nativeConnected = true;
  status.lastError = "";
  if (rules.showAllProcesses) native.send(snapshotRequest(true));
  startPopupExtras();
}

function ensureReady(): Promise<void> {
  if (ready && native.connected()) return ready;
  ready = handshake().catch((error: unknown) => {
    ready = null;
    status.nativeConnected = native.connected();
    throw error;
  });
  return ready;
}

async function applyRules(next: ExtensionRules): Promise<void> {
  await rulesLoaded;
  rules = freezeRules(next);
  if (native.connected() && status.nativeConnected) {
    const revision = ++policyRevision;
    status.applying = true;
    publish();
    native.send(policyMessage(rules, revision));
    native.send(snapshotRequest(rules.showAllProcesses));
    const confirmed = await session
      .waitFor(
        (message) => message.type === "AUDIO_POLICY_APPLIED" && message.settled && message.revision >= revision,
        8000,
      )
      .then(
        () => true,
        () => false,
      );
    if (revision !== policyRevision) return;
    status.applying = false;
    if (!confirmed) status.lastError = t("errorRulesUnconfirmed");
  }
  await saveRules(rules);
  publish();
}

export function startBackground(): void {
  const capabilities = detectCapabilities();
  const adapter = browserAdapter();
  const markUnavailable = (): void => {
    if (capabilities.nativeMessaging) return;
    status.lastError = adapter.family() === "firefox" ? t("errorBrowserUnsupported") : t("errorHelperMissing");
    if (adapter.family() !== "firefox") status.problem = "helper-missing";
  };
  markUnavailable();
  adapter.onCommand((command) => {
    if (command === MUTE_COMMAND) void applyRules({ ...rules, shareMuted: !rules.shareMuted });
  });
  adapter.onInstalled((reason) => {
    if (reason === "install") void adapter.openTab(adapter.getRuntimeUrl("onboarding.html")).catch(() => undefined);
  });
  adapter.onConnect((port) => {
    if (port.name === "popup") {
      popups.add(port);
      port.postMessage({ type: "icons", icons: extras.iconSnapshot() });
      port.postMessage({ type: "levels", levels: extras.levelSnapshot() });
      void ensureReady()
        .then(() => {
          startPopupExtras();
          publish();
        })
        .catch(() => {
          publish();
        });
      port.onDisconnect.addListener(() => {
        popups.delete(port);
        if (popups.size === 0) extras.setMetering(false);
        if (popups.size === 0 && !session.sharing() && !session.isCapturing() && !recovering) disconnectNative();
      });
      port.onMessage.addListener((message: unknown) => {
        if (!message || typeof message !== "object") return;
        const popupMessage = message as {
          type?: string;
          rules?: ExtensionRules;
          tabId?: number | null;
          origin?: string;
        };
        if (popupMessage.type === "get-state") port.postMessage({ type: "state", state: snapshot() });
        if (popupMessage.type === "set-rules" && popupMessage.rules) void applyRules(popupMessage.rules);
        if (popupMessage.type === "stop-share" && typeof popupMessage.origin === "string") {
          session.stop(popupMessage.tabId ?? null, popupMessage.origin);
        }
      });
      port.postMessage({ type: "state", state: snapshot() });
      return;
    }

    if (port.name !== "content") return;
    const client = session.addClient(port);
    port.onMessage.addListener((message: unknown) => {
      if (!message || typeof message !== "object") return;
      const contentMessage = message as {
        type?: string;
        requestId?: number;
        message?: string;
        sessions?: number;
        stats?: unknown;
      };
      client.lastSeen = Date.now();
      if (contentMessage.type === "heartbeat") return;
      if (contentMessage.type === "stats") {
        if (client.sessions === 0) return;
        const stats = readPlaybackStats(contentMessage.stats, client.origin);
        if (stats) {
          status.playbackStats = stats;
          publish();
        }
        return;
      }
      if (contentMessage.type === "begin-share") {
        void (async () => {
          try {
            await ensureReady();
            await session.begin(client);
            port.postMessage({ type: "share-ready", requestId: contentMessage.requestId });
            publish();
          } catch (error) {
            if (!rules.protectionEnabled) {
              try {
                port.postMessage({ type: "share-skipped", requestId: contentMessage.requestId });
              } catch {
                return;
              }
              publish();
              return;
            }
            const text = error instanceof Error ? error.message : t("errorShareUnprotected");
            notify(text);
            try {
              port.postMessage({ type: "share-failed", requestId: contentMessage.requestId, message: text });
            } catch {
              return;
            }
            publish();
          }
        })();
        return;
      }
      if (contentMessage.type === "resume-share") {
        const count = Math.min(16, Math.max(1, Math.floor(Number(contentMessage.sessions) || 1)));
        void (async () => {
          try {
            await ensureReady();
            await session.begin(client, count);
            port.postMessage({ type: "share-resumed", requestId: contentMessage.requestId });
          } catch (error) {
            const text = error instanceof Error ? error.message : t("errorShareUnprotected");
            try {
              port.postMessage({ type: "share-failed", requestId: contentMessage.requestId, message: text });
            } catch {
              return;
            }
          }
          publish();
        })();
        return;
      }
      if (contentMessage.type === "end-share") {
        session.end(client);
        if (!session.sharing() && popups.size === 0 && !recovering) disconnectNative();
        return;
      }
      if (contentMessage.type === "protect-failed") notify(t("errorShareUnprotected"));
    });
  });

  setInterval(() => {
    session.sweep();
  }, SWEEP_INTERVAL_MS);

  rulesLoaded = loadRules()
    .then((loaded) => {
      rules = freezeRules(loaded);
      status = createStatus(rules, false, false);
      markUnavailable();
    })
    .catch(() => undefined)
    .then(publish);
}
