#pragma once

#include "process/ProcessTree.hpp"

#include <cstdint>
#include <string>
#include <unordered_set>
#include <vector>

namespace shareguard {

std::vector<RawProcess> enumerateProcesses();
std::unordered_set<std::uint32_t> visibleWindowProcessIds();
std::unordered_set<std::uint32_t> activeAudioProcessIds();
std::wstring processExecutableName(std::uint32_t pid);
bool processRunning(std::uint32_t pid);

}
