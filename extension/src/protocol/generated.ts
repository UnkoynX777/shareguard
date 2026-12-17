// Generated from protocol/messages.json by scripts/generate-protocol.mjs. Do not edit.

export const PROTOCOL_VERSION = 4;
export const MIN_PROTOCOL_VERSION = 3;
export const BROWSER_VALUES = ["chromium", "firefox"] as const;
export type Browser = (typeof BROWSER_VALUES)[number];
export const CAPTURE_STRATEGY_VALUES = [
  "SystemLoopback",
  "SingleProcessExclusion",
  "AllowedProcessMix",
  "Muted",
] as const;
export type CaptureStrategy = (typeof CAPTURE_STRATEGY_VALUES)[number];
export const SAMPLE_FORMAT_VALUES = ["s16le"] as const;
export type SampleFormat = (typeof SAMPLE_FORMAT_VALUES)[number];

export class ProtocolError extends Error {}

function readObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ProtocolError(`${path} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function readString(value: unknown, path: string, maxLength: number): string {
  if (typeof value !== "string") throw new ProtocolError(`${path} must be a string.`);
  if (value.length > maxLength) throw new ProtocolError(`${path} is longer than ${maxLength} characters.`);
  return value;
}

function readBool(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") throw new ProtocolError(`${path} must be a boolean.`);
  return value;
}

function readUint(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new ProtocolError(`${path} must be a non-negative integer.`);
  }
  return value;
}

function readEnum<T extends string>(value: unknown, path: string, values: readonly T[]): T {
  const match = values.find((candidate) => candidate === value);
  if (match === undefined) throw new ProtocolError(`${path} must be one of ${values.join(", ")}.`);
  return match;
}

function readArray<T>(value: unknown, path: string, maxItems: number, item: (value: unknown, path: string) => T): T[] {
  if (!Array.isArray(value)) throw new ProtocolError(`${path} must be a list.`);
  if (value.length > maxItems) throw new ProtocolError(`${path} has more than ${maxItems} items.`);
  return value.map((entry: unknown, index) => item(entry, `${path}[${index}]`));
}

export interface ClientInfo {
  browser: Browser;
  extensionVersion?: string;
}

function readClientInfo(value: unknown, path: string): ClientInfo {
  const source = readObject(value, path);
  const result: ClientInfo = { browser: readEnum(source.browser, `${path}.browser`, BROWSER_VALUES) };
  if (source.extensionVersion !== undefined) {
    result.extensionVersion = readString(source.extensionVersion, `${path}.extensionVersion`, 32);
  }
  return result;
}

export interface Capabilities {
  processLoopback: boolean;
  deviceIndependentCapture: boolean;
  privacyGate: boolean;
  architecture: string;
  windowsBuild: number;
  remoteSession: boolean;
  outputDevice: boolean;
}

function readCapabilities(value: unknown, path: string): Capabilities {
  const source = readObject(value, path);
  const result: Capabilities = {
    processLoopback: readBool(source.processLoopback, `${path}.processLoopback`),
    deviceIndependentCapture: readBool(source.deviceIndependentCapture, `${path}.deviceIndependentCapture`),
    privacyGate: readBool(source.privacyGate, `${path}.privacyGate`),
    architecture: readString(source.architecture, `${path}.architecture`, 16),
    windowsBuild: readUint(source.windowsBuild, `${path}.windowsBuild`),
    remoteSession: readBool(source.remoteSession, `${path}.remoteSession`),
    outputDevice: readBool(source.outputDevice, `${path}.outputDevice`),
  };
  return result;
}

export interface ProcessInfo {
  id: string;
  rootPid: number;
  name: string;
  executable: string;
  audioActive: boolean;
  processCount: number;
}

function readProcessInfo(value: unknown, path: string): ProcessInfo {
  const source = readObject(value, path);
  const result: ProcessInfo = {
    id: readString(source.id, `${path}.id`, 512),
    rootPid: readUint(source.rootPid, `${path}.rootPid`),
    name: readString(source.name, `${path}.name`, 512),
    executable: readString(source.executable, `${path}.executable`, 512),
    audioActive: readBool(source.audioActive, `${path}.audioActive`),
    processCount: readUint(source.processCount, `${path}.processCount`),
  };
  return result;
}

export interface AppIcon {
  id: string;
  png: string;
}

function readAppIcon(value: unknown, path: string): AppIcon {
  const source = readObject(value, path);
  const result: AppIcon = {
    id: readString(source.id, `${path}.id`, 512),
    png: readString(source.png, `${path}.png`, 16384),
  };
  return result;
}

export interface AppLevel {
  id: string;
  level: number;
}

function readAppLevel(value: unknown, path: string): AppLevel {
  const source = readObject(value, path);
  const result: AppLevel = {
    id: readString(source.id, `${path}.id`, 512),
    level: readUint(source.level, `${path}.level`),
  };
  return result;
}

export interface HelloMessage {
  type: "HELLO";
  protocolVersion: number;
  minProtocolVersion?: number;
  client: ClientInfo;
}

function readHelloMessage(value: unknown, path: string): HelloMessage {
  const source = readObject(value, path);
  const result: HelloMessage = {
    type: "HELLO",
    protocolVersion: readUint(source.protocolVersion, `${path}.protocolVersion`),
    client: readClientInfo(source.client, `${path}.client`),
  };
  if (source.minProtocolVersion !== undefined) {
    result.minProtocolVersion = readUint(source.minProtocolVersion, `${path}.minProtocolVersion`);
  }
  return result;
}

export interface GetProcessSnapshotMessage {
  type: "GET_PROCESS_SNAPSHOT";
  includeBackground?: boolean;
}

function readGetProcessSnapshotMessage(value: unknown, path: string): GetProcessSnapshotMessage {
  const source = readObject(value, path);
  const result: GetProcessSnapshotMessage = { type: "GET_PROCESS_SNAPSHOT" };
  if (source.includeBackground !== undefined) {
    result.includeBackground = readBool(source.includeBackground, `${path}.includeBackground`);
  }
  return result;
}

export interface GetAppIconsMessage {
  type: "GET_APP_ICONS";
  ids: string[];
}

function readGetAppIconsMessage(value: unknown, path: string): GetAppIconsMessage {
  const source = readObject(value, path);
  const result: GetAppIconsMessage = {
    type: "GET_APP_ICONS",
    ids: readArray(source.ids, `${path}.ids`, 32, (item, itemPath) => readString(item, itemPath, 512)),
  };
  return result;
}

export interface SetLevelMetersMessage {
  type: "SET_LEVEL_METERS";
  enabled: boolean;
}

function readSetLevelMetersMessage(value: unknown, path: string): SetLevelMetersMessage {
  const source = readObject(value, path);
  const result: SetLevelMetersMessage = {
    type: "SET_LEVEL_METERS",
    enabled: readBool(source.enabled, `${path}.enabled`),
  };
  return result;
}

export interface SetAudioPolicyMessage {
  type: "SET_AUDIO_POLICY";
  protectionEnabled: boolean;
  blocked: string[];
  revision: number;
  muteAll?: boolean;
}

function readSetAudioPolicyMessage(value: unknown, path: string): SetAudioPolicyMessage {
  const source = readObject(value, path);
  const result: SetAudioPolicyMessage = {
    type: "SET_AUDIO_POLICY",
    protectionEnabled: readBool(source.protectionEnabled, `${path}.protectionEnabled`),
    blocked: readArray(source.blocked, `${path}.blocked`, 1024, (item, itemPath) => readString(item, itemPath, 512)),
    revision: readUint(source.revision, `${path}.revision`),
  };
  if (source.muteAll !== undefined) {
    result.muteAll = readBool(source.muteAll, `${path}.muteAll`);
  }
  return result;
}

export interface StartCaptureMessage {
  type: "START_CAPTURE";
}

function readStartCaptureMessage(value: unknown, path: string): StartCaptureMessage {
  readObject(value, path);
  const result: StartCaptureMessage = { type: "START_CAPTURE" };
  return result;
}

export interface StopCaptureMessage {
  type: "STOP_CAPTURE";
}

function readStopCaptureMessage(value: unknown, path: string): StopCaptureMessage {
  readObject(value, path);
  const result: StopCaptureMessage = { type: "STOP_CAPTURE" };
  return result;
}

export interface GetStatusMessage {
  type: "GET_STATUS";
}

function readGetStatusMessage(value: unknown, path: string): GetStatusMessage {
  readObject(value, path);
  const result: GetStatusMessage = { type: "GET_STATUS" };
  return result;
}

export interface PingMessage {
  type: "PING";
}

function readPingMessage(value: unknown, path: string): PingMessage {
  readObject(value, path);
  const result: PingMessage = { type: "PING" };
  return result;
}

export interface HelloAckMessage {
  type: "HELLO_ACK";
  protocolVersion: number;
  minProtocolVersion: number;
  nativeVersion: string;
  capabilities: Capabilities;
}

function readHelloAckMessage(value: unknown, path: string): HelloAckMessage {
  const source = readObject(value, path);
  const result: HelloAckMessage = {
    type: "HELLO_ACK",
    protocolVersion: readUint(source.protocolVersion, `${path}.protocolVersion`),
    minProtocolVersion: readUint(source.minProtocolVersion, `${path}.minProtocolVersion`),
    nativeVersion: readString(source.nativeVersion, `${path}.nativeVersion`, 32),
    capabilities: readCapabilities(source.capabilities, `${path}.capabilities`),
  };
  return result;
}

export interface ProcessSnapshotMessage {
  type: "PROCESS_SNAPSHOT";
  processes: ProcessInfo[];
}

function readProcessSnapshotMessage(value: unknown, path: string): ProcessSnapshotMessage {
  const source = readObject(value, path);
  const result: ProcessSnapshotMessage = {
    type: "PROCESS_SNAPSHOT",
    processes: readArray(source.processes, `${path}.processes`, 4096, (item, itemPath) =>
      readProcessInfo(item, itemPath),
    ),
  };
  return result;
}

export interface ProcessDiffMessage {
  type: "PROCESS_DIFF";
  added: ProcessInfo[];
  removed: string[];
  updated: ProcessInfo[];
}

function readProcessDiffMessage(value: unknown, path: string): ProcessDiffMessage {
  const source = readObject(value, path);
  const result: ProcessDiffMessage = {
    type: "PROCESS_DIFF",
    added: readArray(source.added, `${path}.added`, 4096, (item, itemPath) => readProcessInfo(item, itemPath)),
    removed: readArray(source.removed, `${path}.removed`, 4096, (item, itemPath) => readString(item, itemPath, 512)),
    updated: readArray(source.updated, `${path}.updated`, 4096, (item, itemPath) => readProcessInfo(item, itemPath)),
  };
  return result;
}

export interface AppIconsMessage {
  type: "APP_ICONS";
  icons: AppIcon[];
}

function readAppIconsMessage(value: unknown, path: string): AppIconsMessage {
  const source = readObject(value, path);
  const result: AppIconsMessage = {
    type: "APP_ICONS",
    icons: readArray(source.icons, `${path}.icons`, 32, (item, itemPath) => readAppIcon(item, itemPath)),
  };
  return result;
}

export interface AudioLevelsMessage {
  type: "AUDIO_LEVELS";
  levels: AppLevel[];
}

function readAudioLevelsMessage(value: unknown, path: string): AudioLevelsMessage {
  const source = readObject(value, path);
  const result: AudioLevelsMessage = {
    type: "AUDIO_LEVELS",
    levels: readArray(source.levels, `${path}.levels`, 4096, (item, itemPath) => readAppLevel(item, itemPath)),
  };
  return result;
}

export interface AudioPolicyAppliedMessage {
  type: "AUDIO_POLICY_APPLIED";
  captureStrategy: CaptureStrategy;
  blockedCount: number;
  revision: number;
  settled: boolean;
}

function readAudioPolicyAppliedMessage(value: unknown, path: string): AudioPolicyAppliedMessage {
  const source = readObject(value, path);
  const result: AudioPolicyAppliedMessage = {
    type: "AUDIO_POLICY_APPLIED",
    captureStrategy: readEnum(source.captureStrategy, `${path}.captureStrategy`, CAPTURE_STRATEGY_VALUES),
    blockedCount: readUint(source.blockedCount, `${path}.blockedCount`),
    revision: readUint(source.revision, `${path}.revision`),
    settled: readBool(source.settled, `${path}.settled`),
  };
  return result;
}

export interface AudioFrameMessage {
  type: "AUDIO_FRAME";
  sequence: number;
  sampleRate: number;
  channels: number;
  format: SampleFormat;
  data: string;
}

function readAudioFrameMessage(value: unknown, path: string): AudioFrameMessage {
  const source = readObject(value, path);
  const result: AudioFrameMessage = {
    type: "AUDIO_FRAME",
    sequence: readUint(source.sequence, `${path}.sequence`),
    sampleRate: readUint(source.sampleRate, `${path}.sampleRate`),
    channels: readUint(source.channels, `${path}.channels`),
    format: readEnum(source.format, `${path}.format`, SAMPLE_FORMAT_VALUES),
    data: readString(source.data, `${path}.data`, 65536),
  };
  return result;
}

export interface CaptureStartedMessage {
  type: "CAPTURE_STARTED";
  captureStrategy: CaptureStrategy;
}

function readCaptureStartedMessage(value: unknown, path: string): CaptureStartedMessage {
  const source = readObject(value, path);
  const result: CaptureStartedMessage = {
    type: "CAPTURE_STARTED",
    captureStrategy: readEnum(source.captureStrategy, `${path}.captureStrategy`, CAPTURE_STRATEGY_VALUES),
  };
  return result;
}

export interface CaptureStoppedMessage {
  type: "CAPTURE_STOPPED";
  captureStrategy: CaptureStrategy;
}

function readCaptureStoppedMessage(value: unknown, path: string): CaptureStoppedMessage {
  const source = readObject(value, path);
  const result: CaptureStoppedMessage = {
    type: "CAPTURE_STOPPED",
    captureStrategy: readEnum(source.captureStrategy, `${path}.captureStrategy`, CAPTURE_STRATEGY_VALUES),
  };
  return result;
}

export interface StatusMessage {
  type: "STATUS";
  capturing: boolean;
  sharing: boolean;
  protectionEnabled: boolean;
  captureStrategy: CaptureStrategy;
  blockedCount: number;
  activeSourceCount: number;
  lastError: string;
}

function readStatusMessage(value: unknown, path: string): StatusMessage {
  const source = readObject(value, path);
  const result: StatusMessage = {
    type: "STATUS",
    capturing: readBool(source.capturing, `${path}.capturing`),
    sharing: readBool(source.sharing, `${path}.sharing`),
    protectionEnabled: readBool(source.protectionEnabled, `${path}.protectionEnabled`),
    captureStrategy: readEnum(source.captureStrategy, `${path}.captureStrategy`, CAPTURE_STRATEGY_VALUES),
    blockedCount: readUint(source.blockedCount, `${path}.blockedCount`),
    activeSourceCount: readUint(source.activeSourceCount, `${path}.activeSourceCount`),
    lastError: readString(source.lastError, `${path}.lastError`, 1024),
  };
  return result;
}

export interface StatsMessage {
  type: "STATS";
  captureStrategy: CaptureStrategy;
  sources: number;
  capturedFramesPerSecond: number;
  sentFramesPerSecond: number;
  queueMs: number;
  underruns: number;
  jitterDrops: number;
  transportDrops: number;
  discontinuities: number;
  timerResyncs: number;
  gateCloses: number;
}

function readStatsMessage(value: unknown, path: string): StatsMessage {
  const source = readObject(value, path);
  const result: StatsMessage = {
    type: "STATS",
    captureStrategy: readEnum(source.captureStrategy, `${path}.captureStrategy`, CAPTURE_STRATEGY_VALUES),
    sources: readUint(source.sources, `${path}.sources`),
    capturedFramesPerSecond: readUint(source.capturedFramesPerSecond, `${path}.capturedFramesPerSecond`),
    sentFramesPerSecond: readUint(source.sentFramesPerSecond, `${path}.sentFramesPerSecond`),
    queueMs: readUint(source.queueMs, `${path}.queueMs`),
    underruns: readUint(source.underruns, `${path}.underruns`),
    jitterDrops: readUint(source.jitterDrops, `${path}.jitterDrops`),
    transportDrops: readUint(source.transportDrops, `${path}.transportDrops`),
    discontinuities: readUint(source.discontinuities, `${path}.discontinuities`),
    timerResyncs: readUint(source.timerResyncs, `${path}.timerResyncs`),
    gateCloses: readUint(source.gateCloses, `${path}.gateCloses`),
  };
  return result;
}

export interface ErrorMessage {
  type: "ERROR";
  code: string;
  message: string;
}

function readErrorMessage(value: unknown, path: string): ErrorMessage {
  const source = readObject(value, path);
  const result: ErrorMessage = {
    type: "ERROR",
    code: readString(source.code, `${path}.code`, 64),
    message: readString(source.message, `${path}.message`, 1024),
  };
  return result;
}

export interface PongMessage {
  type: "PONG";
}

function readPongMessage(value: unknown, path: string): PongMessage {
  readObject(value, path);
  const result: PongMessage = { type: "PONG" };
  return result;
}

export type ClientMessage =
  | HelloMessage
  | GetProcessSnapshotMessage
  | GetAppIconsMessage
  | SetLevelMetersMessage
  | SetAudioPolicyMessage
  | StartCaptureMessage
  | StopCaptureMessage
  | GetStatusMessage
  | PingMessage;
export type HelperMessage =
  | HelloAckMessage
  | ProcessSnapshotMessage
  | ProcessDiffMessage
  | AppIconsMessage
  | AudioLevelsMessage
  | AudioPolicyAppliedMessage
  | AudioFrameMessage
  | CaptureStartedMessage
  | CaptureStoppedMessage
  | StatusMessage
  | StatsMessage
  | ErrorMessage
  | PongMessage;

export function parseClientMessage(value: unknown): ClientMessage {
  const source = readObject(value, "message");
  switch (source.type) {
    case "HELLO":
      return readHelloMessage(source, "HELLO");
    case "GET_PROCESS_SNAPSHOT":
      return readGetProcessSnapshotMessage(source, "GET_PROCESS_SNAPSHOT");
    case "GET_APP_ICONS":
      return readGetAppIconsMessage(source, "GET_APP_ICONS");
    case "SET_LEVEL_METERS":
      return readSetLevelMetersMessage(source, "SET_LEVEL_METERS");
    case "SET_AUDIO_POLICY":
      return readSetAudioPolicyMessage(source, "SET_AUDIO_POLICY");
    case "START_CAPTURE":
      return readStartCaptureMessage(source, "START_CAPTURE");
    case "STOP_CAPTURE":
      return readStopCaptureMessage(source, "STOP_CAPTURE");
    case "GET_STATUS":
      return readGetStatusMessage(source, "GET_STATUS");
    case "PING":
      return readPingMessage(source, "PING");
    default:
      throw new ProtocolError(`Unknown message type: ${String(source.type)}`);
  }
}

export function parseHelperMessage(value: unknown): HelperMessage {
  const source = readObject(value, "message");
  switch (source.type) {
    case "HELLO_ACK":
      return readHelloAckMessage(source, "HELLO_ACK");
    case "PROCESS_SNAPSHOT":
      return readProcessSnapshotMessage(source, "PROCESS_SNAPSHOT");
    case "PROCESS_DIFF":
      return readProcessDiffMessage(source, "PROCESS_DIFF");
    case "APP_ICONS":
      return readAppIconsMessage(source, "APP_ICONS");
    case "AUDIO_LEVELS":
      return readAudioLevelsMessage(source, "AUDIO_LEVELS");
    case "AUDIO_POLICY_APPLIED":
      return readAudioPolicyAppliedMessage(source, "AUDIO_POLICY_APPLIED");
    case "AUDIO_FRAME":
      return readAudioFrameMessage(source, "AUDIO_FRAME");
    case "CAPTURE_STARTED":
      return readCaptureStartedMessage(source, "CAPTURE_STARTED");
    case "CAPTURE_STOPPED":
      return readCaptureStoppedMessage(source, "CAPTURE_STOPPED");
    case "STATUS":
      return readStatusMessage(source, "STATUS");
    case "STATS":
      return readStatsMessage(source, "STATS");
    case "ERROR":
      return readErrorMessage(source, "ERROR");
    case "PONG":
      return readPongMessage(source, "PONG");
    default:
      throw new ProtocolError(`Unknown message type: ${String(source.type)}`);
  }
}
