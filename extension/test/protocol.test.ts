import { describe, expect, it } from "vitest";
import {
  MIN_PROTOCOL_VERSION,
  PROTOCOL_VERSION,
  ProtocolError,
  parseClientMessage,
  parseHelperMessage,
  type HelloAckMessage,
} from "../src/protocol/generated";
import { helloMessage, policyMessage, protocolOverlaps, snapshotRequest } from "../src/protocol/native-protocol";

const ack: HelloAckMessage = {
  type: "HELLO_ACK",
  protocolVersion: PROTOCOL_VERSION,
  minProtocolVersion: MIN_PROTOCOL_VERSION,
  nativeVersion: "0.4.0",
  capabilities: {
    processLoopback: true,
    deviceIndependentCapture: true,
    privacyGate: true,
    architecture: "x64",
    windowsBuild: 26100,
    remoteSession: false,
    outputDevice: true,
  },
};

describe("native protocol", () => {
  it("every message the extension sends parses against the schema", () => {
    const rules = {
      protectionEnabled: false,
      blockedApplications: ["discord.exe"],
      showAllProcesses: false,
      shareMuted: false,
      profiles: [],
      activeProfile: "meeting",
    };
    for (const message of [helloMessage("firefox", "0.4.0"), policyMessage(rules, 3), snapshotRequest(true)]) {
      expect(parseClientMessage(JSON.parse(JSON.stringify(message)))).toEqual(message);
    }
  });

  it("reads helper messages and keeps only schema fields", () => {
    expect(parseHelperMessage({ ...ack, extra: 1 })).toEqual(ack);
    expect(
      parseHelperMessage({
        type: "PROCESS_DIFF",
        added: [{ id: "a.exe", rootPid: 1, name: "A", executable: "a.exe", audioActive: true, processCount: 2 }],
        removed: ["b.exe"],
        updated: [],
      }),
    ).toMatchObject({ type: "PROCESS_DIFF", removed: ["b.exe"] });
  });

  it("rejects malformed helper messages with the failing path", () => {
    expect(() => parseHelperMessage(null)).toThrow(ProtocolError);
    expect(() => parseHelperMessage({ type: "LAUNCH" })).toThrow("Unknown message type: LAUNCH");
    expect(() => parseHelperMessage({ ...ack, capabilities: { ...ack.capabilities, windowsBuild: -1 } })).toThrow(
      "HELLO_ACK.capabilities.windowsBuild must be a non-negative integer.",
    );
    expect(() =>
      parseHelperMessage({
        type: "AUDIO_POLICY_APPLIED",
        captureStrategy: "Everything",
        blockedCount: 0,
        revision: 1,
        settled: true,
      }),
    ).toThrow("AUDIO_POLICY_APPLIED.captureStrategy must be one of");
    expect(() =>
      parseHelperMessage({
        type: "PROCESS_SNAPSHOT",
        processes: [{ id: "a.exe", rootPid: 1, name: 5, executable: "a.exe", audioActive: true, processCount: 1 }],
      }),
    ).toThrow("PROCESS_SNAPSHOT.processes[0].name must be a string.");
  });

  it("accepts any helper whose version range overlaps the extension's", () => {
    expect(protocolOverlaps(ack)).toBe(true);
    expect(
      protocolOverlaps({ ...ack, protocolVersion: PROTOCOL_VERSION + 4, minProtocolVersion: PROTOCOL_VERSION }),
    ).toBe(true);
    expect(protocolOverlaps({ ...ack, protocolVersion: MIN_PROTOCOL_VERSION - 1, minProtocolVersion: 1 })).toBe(false);
    expect(
      protocolOverlaps({ ...ack, protocolVersion: PROTOCOL_VERSION + 4, minProtocolVersion: PROTOCOL_VERSION + 1 }),
    ).toBe(false);
  });
});
