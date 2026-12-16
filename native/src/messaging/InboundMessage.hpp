#pragma once

#include "policy/AudioPolicy.hpp"

#include <optional>
#include <string>

namespace shareguard {

constexpr std::size_t kMaxBlockedApplications = 1024;
constexpr std::size_t kMaxIdentityLength = 512;

struct InboundMessage {
  std::string type;
  std::optional<int> protocolVersion;
  std::string browser;
  bool includeBackground = false;
  AudioPolicy policy;
};

std::optional<InboundMessage> parseInboundMessage(const std::string& json, std::string& error);

}
