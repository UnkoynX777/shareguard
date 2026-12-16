import type { ExtensionRules } from "../shared/types";
import type { BrowserFamily } from "../platform/browser/BrowserAdapter";
import {
  MIN_PROTOCOL_VERSION,
  PROTOCOL_VERSION,
  type GetProcessSnapshotMessage,
  type HelloAckMessage,
  type HelloMessage,
  type SetAudioPolicyMessage,
} from "./generated";

export function helloMessage(browser: BrowserFamily, extensionVersion: string): HelloMessage {
  return {
    type: "HELLO",
    protocolVersion: PROTOCOL_VERSION,
    minProtocolVersion: MIN_PROTOCOL_VERSION,
    client: { browser, extensionVersion },
  };
}

export function policyMessage(rules: ExtensionRules, revision: number): SetAudioPolicyMessage {
  return {
    type: "SET_AUDIO_POLICY",
    protectionEnabled: rules.protectionEnabled,
    blocked: [...rules.blockedApplications],
    revision,
    ...(rules.shareMuted ? { muteAll: true } : {}),
  };
}

export function snapshotRequest(includeBackground: boolean): GetProcessSnapshotMessage {
  return { type: "GET_PROCESS_SNAPSHOT", includeBackground };
}

export function protocolOverlaps(ack: HelloAckMessage): boolean {
  return ack.minProtocolVersion <= PROTOCOL_VERSION && MIN_PROTOCOL_VERSION <= ack.protocolVersion;
}
