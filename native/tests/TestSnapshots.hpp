#pragma once

#include "policy/AudioPolicy.hpp"
#include "process/ProcessModel.hpp"

#include <algorithm>
#include <cstdint>
#include <initializer_list>
#include <string>
#include <vector>

namespace shareguard::testing {

inline ApplicationGroup playingApp(const std::string& id, std::uint32_t rootPid) {
  ApplicationGroup group;
  group.id = id;
  group.audioActive = true;
  group.rootPids = {rootPid};
  group.pids = {rootPid};
  return group;
}

inline AudioPolicy blocking(std::initializer_list<const char*> identities) {
  AudioPolicy policy;
  policy.protectionEnabled = true;
  for (const char* identity : identities) policy.blockedIds.emplace_back(identity);
  return policy;
}

inline bool contains(const std::vector<std::uint32_t>& pids, std::uint32_t pid) {
  return std::find(pids.begin(), pids.end(), pid) != pids.end();
}

}
