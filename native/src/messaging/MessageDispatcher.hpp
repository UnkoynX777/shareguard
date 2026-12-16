#pragma once

#include "messaging/NativeMessagingHost.hpp"
#include "messaging/generated/ProtocolMessages.hpp"
#include "policy/AudioPolicy.hpp"
#include "process/ProcessModel.hpp"

#include <functional>
#include <string>
#include <vector>

namespace shareguard {

AudioPolicy policyFromMessage(const protocol::SetAudioPolicyMessage& message);

class MessageDispatcher {
 public:
  struct Actions {
    std::function<ProcessSnapshot(bool includeBackground)> snapshot;
    std::function<void(bool includeBackground)> setIncludeBackground;
    std::function<std::uint64_t(const AudioPolicy& policy)> applyPolicy;
    std::function<bool()> capturing;
    std::function<bool(std::string& code, std::string& error)> startCapture;
    std::function<void()> stopCapture;
    std::function<std::string()> status;
    std::function<const char*()> strategyName;
    std::function<int()> blockedCount;
    std::function<std::string(const std::vector<std::string>& ids)> appIcons;
    std::function<void(bool enabled)> setLevelMeters;
  };

  void handle(const std::string& json, const std::function<void(const std::string&)>& send, Actions& actions);
};

}
