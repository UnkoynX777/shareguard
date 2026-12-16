// clang-format off
// Generated from protocol/messages.json by scripts/generate-protocol.mjs. Do not edit.
#pragma once

#include <cstdint>
#include <optional>
#include <string>
#include <variant>
#include <vector>

namespace shareguard::protocol {

constexpr std::uint64_t kProtocolVersion = 4;
constexpr std::uint64_t kMinProtocolVersion = 3;

struct ClientInfo {
  std::string browser;
  std::optional<std::string> extensionVersion;
};

struct Capabilities {
  bool processLoopback = false;
  bool deviceIndependentCapture = false;
  bool privacyGate = false;
  std::string architecture;
  std::uint64_t windowsBuild = 0;
  bool remoteSession = false;
  bool outputDevice = false;
};

struct ProcessInfo {
  std::string id;
  std::uint64_t rootPid = 0;
  std::string name;
  std::string executable;
  bool audioActive = false;
  std::uint64_t processCount = 0;
};

struct AppIcon {
  std::string id;
  std::string png;
};

struct AppLevel {
  std::string id;
  std::uint64_t level = 0;
};

struct HelloMessage {
  static constexpr const char* kType = "HELLO";
  std::uint64_t protocolVersion = 0;
  std::optional<std::uint64_t> minProtocolVersion;
  ClientInfo client;
};

struct GetProcessSnapshotMessage {
  static constexpr const char* kType = "GET_PROCESS_SNAPSHOT";
  std::optional<bool> includeBackground;
};

struct GetAppIconsMessage {
  static constexpr const char* kType = "GET_APP_ICONS";
  std::vector<std::string> ids;
};

struct SetLevelMetersMessage {
  static constexpr const char* kType = "SET_LEVEL_METERS";
  bool enabled = false;
};

struct SetAudioPolicyMessage {
  static constexpr const char* kType = "SET_AUDIO_POLICY";
  bool protectionEnabled = false;
  std::vector<std::string> blocked;
  std::uint64_t revision = 0;
  std::optional<bool> muteAll;
};

struct StartCaptureMessage {
  static constexpr const char* kType = "START_CAPTURE";
};

struct StopCaptureMessage {
  static constexpr const char* kType = "STOP_CAPTURE";
};

struct GetStatusMessage {
  static constexpr const char* kType = "GET_STATUS";
};

struct PingMessage {
  static constexpr const char* kType = "PING";
};

struct HelloAckMessage {
  static constexpr const char* kType = "HELLO_ACK";
  std::uint64_t protocolVersion = 0;
  std::uint64_t minProtocolVersion = 0;
  std::string nativeVersion;
  Capabilities capabilities;
};

struct ProcessSnapshotMessage {
  static constexpr const char* kType = "PROCESS_SNAPSHOT";
  std::vector<ProcessInfo> processes;
};

struct ProcessDiffMessage {
  static constexpr const char* kType = "PROCESS_DIFF";
  std::vector<ProcessInfo> added;
  std::vector<std::string> removed;
  std::vector<ProcessInfo> updated;
};

struct AppIconsMessage {
  static constexpr const char* kType = "APP_ICONS";
  std::vector<AppIcon> icons;
};

struct AudioLevelsMessage {
  static constexpr const char* kType = "AUDIO_LEVELS";
  std::vector<AppLevel> levels;
};

struct AudioPolicyAppliedMessage {
  static constexpr const char* kType = "AUDIO_POLICY_APPLIED";
  std::string captureStrategy;
  std::uint64_t blockedCount = 0;
  std::uint64_t revision = 0;
  bool settled = false;
};

struct AudioFrameMessage {
  static constexpr const char* kType = "AUDIO_FRAME";
  std::uint64_t sequence = 0;
  std::uint64_t sampleRate = 0;
  std::uint64_t channels = 0;
  std::string format;
  std::string data;
};

struct CaptureStartedMessage {
  static constexpr const char* kType = "CAPTURE_STARTED";
  std::string captureStrategy;
};

struct CaptureStoppedMessage {
  static constexpr const char* kType = "CAPTURE_STOPPED";
  std::string captureStrategy;
};

struct StatusMessage {
  static constexpr const char* kType = "STATUS";
  bool capturing = false;
  bool sharing = false;
  bool protectionEnabled = false;
  std::string captureStrategy;
  std::uint64_t blockedCount = 0;
  std::uint64_t activeSourceCount = 0;
  std::string lastError;
};

struct StatsMessage {
  static constexpr const char* kType = "STATS";
  std::string captureStrategy;
  std::uint64_t sources = 0;
  std::uint64_t capturedFramesPerSecond = 0;
  std::uint64_t sentFramesPerSecond = 0;
  std::uint64_t queueMs = 0;
  std::uint64_t underruns = 0;
  std::uint64_t jitterDrops = 0;
  std::uint64_t transportDrops = 0;
  std::uint64_t discontinuities = 0;
  std::uint64_t timerResyncs = 0;
  std::uint64_t gateCloses = 0;
};

struct ErrorMessage {
  static constexpr const char* kType = "ERROR";
  std::string code;
  std::string message;
};

struct PongMessage {
  static constexpr const char* kType = "PONG";
};

using ClientMessage = std::variant<HelloMessage, GetProcessSnapshotMessage, GetAppIconsMessage, SetLevelMetersMessage, SetAudioPolicyMessage, StartCaptureMessage, StopCaptureMessage, GetStatusMessage, PingMessage>;
using HelperMessage = std::variant<HelloAckMessage, ProcessSnapshotMessage, ProcessDiffMessage, AppIconsMessage, AudioLevelsMessage, AudioPolicyAppliedMessage, AudioFrameMessage, CaptureStartedMessage, CaptureStoppedMessage, StatusMessage, StatsMessage, ErrorMessage, PongMessage>;

std::optional<ClientMessage> parseClientMessage(const std::string& json, std::string& error);
std::optional<HelperMessage> parseHelperMessage(const std::string& json, std::string& error);

std::string toJson(const HelloMessage& message);
std::string toJson(const GetProcessSnapshotMessage& message);
std::string toJson(const GetAppIconsMessage& message);
std::string toJson(const SetLevelMetersMessage& message);
std::string toJson(const SetAudioPolicyMessage& message);
std::string toJson(const StartCaptureMessage& message);
std::string toJson(const StopCaptureMessage& message);
std::string toJson(const GetStatusMessage& message);
std::string toJson(const PingMessage& message);
std::string toJson(const HelloAckMessage& message);
std::string toJson(const ProcessSnapshotMessage& message);
std::string toJson(const ProcessDiffMessage& message);
std::string toJson(const AppIconsMessage& message);
std::string toJson(const AudioLevelsMessage& message);
std::string toJson(const AudioPolicyAppliedMessage& message);
std::string toJson(const AudioFrameMessage& message);
std::string toJson(const CaptureStartedMessage& message);
std::string toJson(const CaptureStoppedMessage& message);
std::string toJson(const StatusMessage& message);
std::string toJson(const StatsMessage& message);
std::string toJson(const ErrorMessage& message);
std::string toJson(const PongMessage& message);

}
// clang-format on
