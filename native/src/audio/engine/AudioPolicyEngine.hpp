#pragma once

#include "policy/AudioPolicy.hpp"
#include "process/ProcessModel.hpp"

#include <cstdint>
#include <unordered_map>

namespace shareguard {

bool planCaptures(const CapturePlan& plan, std::uint32_t pid,
                  const std::unordered_map<std::uint32_t, std::uint32_t>& parents);

class AudioPolicyEngine {
 public:
  AudioPolicyEngine();
  explicit AudioPolicyEngine(bool processLoopback);

  bool processLoopback() const { return processLoopback_; }
  CapturePlan plan(const ProcessSnapshot& snapshot, const AudioPolicy& policy) const;
  CapturePlan sessionPlan(const ProcessSnapshot& snapshot, const AudioPolicy& policy, CaptureStrategy floor) const;

 private:
  CapturePlan mixPlan(const ProcessSnapshot& snapshot, const AudioPolicy& policy) const;
  CapturePlan degrade(CapturePlan plan) const;

  bool processLoopback_ = true;
};

}
