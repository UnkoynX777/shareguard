#pragma once

#include "process/ProcessModel.hpp"

#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

namespace shareguard {

struct AppLevel {
  std::string id;
  std::uint32_t level = 0;

  bool operator==(const AppLevel& other) const = default;
};

std::uint32_t levelFromPeak(float peak);

std::vector<AppLevel> groupLevels(const std::vector<ApplicationGroup>& groups,
                                  const std::unordered_map<std::uint32_t, float>& peaks);

}
