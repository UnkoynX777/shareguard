#include "process/AudioLevels.hpp"

#include <algorithm>
#include <cmath>

namespace shareguard {
namespace {

constexpr double kFloorDb = -60.0;

}

std::uint32_t levelFromPeak(float peak) {
  if (!(peak > 0.0f)) return 0;
  const double db = 20.0 * std::log10(std::min(1.0, static_cast<double>(peak)));
  const double scaled = (db - kFloorDb) / -kFloorDb * 100.0;
  return static_cast<std::uint32_t>(std::clamp(std::lround(scaled), 0L, 100L));
}

std::vector<AppLevel> groupLevels(const std::vector<ApplicationGroup>& groups,
                                  const std::unordered_map<std::uint32_t, float>& peaks) {
  std::vector<AppLevel> levels;
  for (const ApplicationGroup& group : groups) {
    float peak = 0.0f;
    for (const std::uint32_t pid : group.pids) {
      const auto found = peaks.find(pid);
      if (found != peaks.end()) peak = std::max(peak, found->second);
    }
    const std::uint32_t level = levelFromPeak(peak);
    if (level > 0) levels.push_back({group.id, level});
  }
  std::sort(levels.begin(), levels.end(),
            [](const AppLevel& left, const AppLevel& right) { return left.id < right.id; });
  return levels;
}

}
