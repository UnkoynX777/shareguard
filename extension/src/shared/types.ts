import type { HelperMessage, ProcessInfo, StatsMessage } from "../protocol/generated";

export type { ProcessDiffMessage } from "../protocol/generated";
export type ProcessView = ProcessInfo;
export type NativeMessage = HelperMessage;

export type HelperStats = Omit<StatsMessage, "type">;

export interface PlaybackStats {
  origin: string;
  bufferedMs: number;
  underruns: number;
  overruns: number;
  sequenceGaps: number;
  jitterMs: number;
  ratePpm: number;
}

export interface ExtensionRules {
  readonly protectionEnabled: boolean;
  readonly blockedApplications: readonly string[];
  readonly showAllProcesses: boolean;
}

export interface ActiveShare {
  origin: string;
  tabId: number | null;
}

export interface ShareStatus {
  nativeConnected: boolean;
  reconnecting: boolean;
  applying: boolean;
  protectionEnabled: boolean;
  sharing: boolean;
  capturing: boolean;
  captureStrategy: string;
  blockedCount: number;
  lastError: string;
  notice: string;
  nativeVersion: string;
  shares: ActiveShare[];
  helperStats: HelperStats | null;
  playbackStats: PlaybackStats | null;
}

export interface PopupSnapshot {
  rules: ExtensionRules;
  processes: ProcessView[];
  status: ShareStatus;
}
