import type { Capabilities, HelperMessage, ProcessInfo, StatsMessage } from "../protocol/generated";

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
  readonly shareMuted: boolean;
  readonly profiles: readonly Profile[];
  readonly activeProfile: string;
}

export interface Profile {
  readonly id: string;
  readonly name: string;
  readonly blocked: readonly string[];
}

export type Problem = "" | "helper-missing" | "helper-outdated";

export type ActionState = "off" | "on" | "sharing" | "error";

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
  notices: string[];
  problem: Problem;
  capabilities: Capabilities | null;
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
