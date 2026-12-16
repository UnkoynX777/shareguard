#include "messaging/Protocol.hpp"

#include "platform/windows/SystemInfo.hpp"
#include "platform/windows/WindowsVersion.hpp"

#include <algorithm>
#include <cctype>

namespace shareguard {
namespace {

std::string base64Encode(const uint8_t* data, size_t size) {
  static constexpr char kAlphabet[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  std::string out;
  out.reserve(((size + 2) / 3) * 4);
  size_t index = 0;
  while (index + 3 <= size) {
    const unsigned value =
        (static_cast<unsigned>(data[index]) << 16) | (static_cast<unsigned>(data[index + 1]) << 8) | data[index + 2];
    out.push_back(kAlphabet[(value >> 18) & 63]);
    out.push_back(kAlphabet[(value >> 12) & 63]);
    out.push_back(kAlphabet[(value >> 6) & 63]);
    out.push_back(kAlphabet[value & 63]);
    index += 3;
  }
  if (index < size) {
    unsigned value = static_cast<unsigned>(data[index]) << 16;
    out.push_back(kAlphabet[(value >> 18) & 63]);
    if (index + 1 < size) {
      value |= static_cast<unsigned>(data[index + 1]) << 8;
      out.push_back(kAlphabet[(value >> 12) & 63]);
      out.push_back(kAlphabet[(value >> 6) & 63]);
      out.push_back('=');
    } else {
      out.push_back(kAlphabet[(value >> 12) & 63]);
      out.push_back('=');
      out.push_back('=');
    }
  }
  return out;
}

std::string clipUtf8(const std::string& text, std::size_t maxBytes) {
  if (text.size() <= maxBytes) return text;
  std::size_t end = maxBytes;
  while (end > 0 && (static_cast<unsigned char>(text[end]) & 0xC0) == 0x80) --end;
  return text.substr(0, end);
}

constexpr std::size_t kMaxNameBytes = 512;
constexpr std::size_t kMaxMessageBytes = 1024;
constexpr std::size_t kMaxCodeBytes = 64;
constexpr std::size_t kMaxIconChars = 16384;
constexpr std::size_t kMaxIcons = 32;
constexpr std::size_t kMaxLevels = 4096;

protocol::ProcessInfo processInfo(const ApplicationGroup& group) {
  protocol::ProcessInfo info;
  info.id = clipUtf8(group.id, kMaxNameBytes);
  info.rootPid = group.rootPids.empty() ? 0 : group.rootPids.front();
  info.name = clipUtf8(group.displayName, kMaxNameBytes);
  info.executable = clipUtf8(group.executableName, kMaxNameBytes);
  info.audioActive = group.audioActive;
  info.processCount = group.pids.size();
  return info;
}

constexpr const char* architectureName() {
#if defined(_M_ARM64)
  return "arm64";
#elif defined(_M_X64)
  return "x64";
#else
  return "unknown";
#endif
}

const ApplicationGroup* findGroup(const std::vector<ApplicationGroup>& groups, const std::string& id) {
  for (const ApplicationGroup& group : groups) {
    if (group.id == id) {
      return &group;
    }
  }
  return nullptr;
}

bool sameGroup(const ApplicationGroup& left, const ApplicationGroup& right) {
  const std::uint32_t leftRoot = left.rootPids.empty() ? 0 : left.rootPids.front();
  const std::uint32_t rightRoot = right.rootPids.empty() ? 0 : right.rootPids.front();
  return left.displayName == right.displayName && left.audioActive == right.audioActive && leftRoot == rightRoot &&
         left.pids.size() == right.pids.size();
}

}

std::string normalizeIdentity(std::string identity) {
  for (char& character : identity) {
    character = static_cast<char>(std::tolower(static_cast<unsigned char>(character)));
  }
  return identity;
}

std::optional<std::uint64_t> negotiateProtocol(const protocol::HelloMessage& hello) {
  const std::uint64_t clientMax = hello.protocolVersion;
  const std::uint64_t clientMin = std::min(hello.minProtocolVersion.value_or(clientMax), clientMax);
  if (clientMin > protocol::kProtocolVersion || protocol::kMinProtocolVersion > clientMax) {
    return std::nullopt;
  }
  return std::min(clientMax, protocol::kProtocolVersion);
}

std::string helloAckJson() {
  protocol::HelloAckMessage ack;
  ack.protocolVersion = protocol::kProtocolVersion;
  ack.minProtocolVersion = protocol::kMinProtocolVersion;
  ack.nativeVersion = kNativeVersion;
  ack.capabilities.processLoopback = windowsMaySupportProcessLoopback();
  ack.capabilities.deviceIndependentCapture = ack.capabilities.processLoopback;
  ack.capabilities.privacyGate = true;
  ack.capabilities.architecture = architectureName();
  ack.capabilities.windowsBuild = currentWindowsVersion().build;
  ack.capabilities.remoteSession = remoteSession();
  ack.capabilities.outputDevice = hasActiveRenderEndpoint();
  return protocol::toJson(ack);
}

std::string processSnapshotJson(const std::vector<ApplicationGroup>& groups) {
  protocol::ProcessSnapshotMessage message;
  message.processes.reserve(groups.size());
  for (const ApplicationGroup& group : groups) {
    message.processes.push_back(processInfo(group));
  }
  return protocol::toJson(message);
}

std::string processDiffJson(const std::vector<ApplicationGroup>& previous, const std::vector<ApplicationGroup>& next) {
  protocol::ProcessDiffMessage message;
  for (const ApplicationGroup& group : next) {
    const ApplicationGroup* old = findGroup(previous, group.id);
    if (old == nullptr) {
      message.added.push_back(processInfo(group));
    } else if (!sameGroup(*old, group)) {
      message.updated.push_back(processInfo(group));
    }
  }
  for (const ApplicationGroup& group : previous) {
    if (findGroup(next, group.id) == nullptr) {
      message.removed.push_back(clipUtf8(group.id, kMaxNameBytes));
    }
  }
  if (message.added.empty() && message.updated.empty() && message.removed.empty()) {
    return {};
  }
  return protocol::toJson(message);
}

std::string appIconsJson(const std::vector<std::pair<std::string, std::vector<std::uint8_t>>>& icons) {
  protocol::AppIconsMessage message;
  for (const auto& [id, png] : icons) {
    if (message.icons.size() == kMaxIcons) break;
    protocol::AppIcon icon;
    icon.id = clipUtf8(id, kMaxNameBytes);
    if (!png.empty() && ((png.size() + 2) / 3) * 4 <= kMaxIconChars) icon.png = base64Encode(png.data(), png.size());
    message.icons.push_back(std::move(icon));
  }
  return protocol::toJson(message);
}

std::string audioLevelsJson(const std::vector<AppLevel>& levels) {
  protocol::AudioLevelsMessage message;
  for (const AppLevel& level : levels) {
    if (message.levels.size() == kMaxLevels) break;
    protocol::AppLevel item;
    item.id = clipUtf8(level.id, kMaxNameBytes);
    item.level = std::min<std::uint64_t>(level.level, 100);
    message.levels.push_back(std::move(item));
  }
  return protocol::toJson(message);
}

std::string audioFrameJson(const AudioFrame& frame) {
  protocol::AudioFrameMessage message;
  message.sequence = frame.sequence;
  message.sampleRate = static_cast<std::uint64_t>(frame.sampleRate);
  message.channels = static_cast<std::uint64_t>(frame.channels);
  message.format = "s16le";
  message.data = base64Encode(frame.pcm.data(), frame.pcm.size());
  return protocol::toJson(message);
}

std::string errorJson(const std::string& code, const std::string& message) {
  protocol::ErrorMessage error;
  error.code = clipUtf8(code, kMaxCodeBytes);
  error.message = clipUtf8(message, kMaxMessageBytes);
  return protocol::toJson(error);
}

std::string policyAppliedJson(const char* strategy, int blockedCount, std::uint64_t revision, bool settled) {
  protocol::AudioPolicyAppliedMessage message;
  message.captureStrategy = strategy;
  message.blockedCount = static_cast<std::uint64_t>(std::max(0, blockedCount));
  message.revision = revision;
  message.settled = settled;
  return protocol::toJson(message);
}

std::string captureStartedJson(const char* strategy) {
  protocol::CaptureStartedMessage message;
  message.captureStrategy = strategy;
  return protocol::toJson(message);
}

std::string captureStoppedJson(const char* strategy) {
  protocol::CaptureStoppedMessage message;
  message.captureStrategy = strategy;
  return protocol::toJson(message);
}

std::string statusJson(bool capturing, bool sharing, bool protectionEnabled, const char* strategy, int blockedCount,
                       int activeSourceCount, const std::string& lastError) {
  protocol::StatusMessage message;
  message.capturing = capturing;
  message.sharing = sharing;
  message.protectionEnabled = protectionEnabled;
  message.captureStrategy = strategy;
  message.blockedCount = static_cast<std::uint64_t>(std::max(0, blockedCount));
  message.activeSourceCount = static_cast<std::uint64_t>(std::max(0, activeSourceCount));
  message.lastError = clipUtf8(lastError, kMaxMessageBytes);
  return protocol::toJson(message);
}

std::string statsJson(const EngineStats& stats) {
  protocol::StatsMessage message;
  message.captureStrategy = stats.strategy;
  message.sources = stats.sources;
  message.capturedFramesPerSecond = stats.capturedFramesPerSecond;
  message.sentFramesPerSecond = stats.sentFramesPerSecond;
  message.queueMs = stats.queueMs;
  message.underruns = stats.underruns;
  message.jitterDrops = stats.jitterDrops;
  message.transportDrops = stats.transportDrops;
  message.discontinuities = stats.discontinuities;
  message.timerResyncs = stats.timerResyncs;
  message.gateCloses = stats.gateCloses;
  return protocol::toJson(message);
}

std::string pongJson() { return protocol::toJson(protocol::PongMessage{}); }

}
