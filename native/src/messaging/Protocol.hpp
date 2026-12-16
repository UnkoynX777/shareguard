#pragma once

#include "audio/engine/EngineStats.hpp"
#include "audio/format/AudioFrame.hpp"
#include "messaging/generated/ProtocolMessages.hpp"
#include "process/AudioLevels.hpp"
#include "process/ProcessModel.hpp"

#include <cstdint>
#include <optional>
#include <string>
#include <utility>
#include <vector>

namespace shareguard {

constexpr const char* kNativeVersion = "0.4.0";

std::string normalizeIdentity(std::string identity);

std::optional<std::uint64_t> negotiateProtocol(const protocol::HelloMessage& hello);

std::string helloAckJson();
std::string processSnapshotJson(const std::vector<ApplicationGroup>& groups);
std::string processDiffJson(const std::vector<ApplicationGroup>& previous, const std::vector<ApplicationGroup>& next);
std::string appIconsJson(const std::vector<std::pair<std::string, std::vector<std::uint8_t>>>& icons);
std::string audioLevelsJson(const std::vector<AppLevel>& levels);
std::string audioFrameJson(const AudioFrame& frame);
std::string errorJson(const std::string& code, const std::string& message);
std::string policyAppliedJson(const char* strategy, int blockedCount, std::uint64_t revision, bool settled);
std::string captureStartedJson(const char* strategy);
std::string captureStoppedJson(const char* strategy);
std::string statusJson(bool capturing, bool sharing, bool protectionEnabled, const char* strategy, int blockedCount,
                       int activeSourceCount, const std::string& lastError);
std::string statsJson(const EngineStats& stats);
std::string pongJson();

}
