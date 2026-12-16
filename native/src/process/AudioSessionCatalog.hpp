#pragma once

#include "platform/windows/ProcessApi.hpp"
#include "process/ProcessModel.hpp"

#include <cstdint>
#include <unordered_set>

namespace shareguard {

class AudioSessionCatalog {
 public:
  AudioSessionProcesses processes() const;
};

}
