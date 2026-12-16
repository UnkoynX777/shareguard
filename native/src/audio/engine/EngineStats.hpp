#pragma once

#include <cstdint>

namespace shareguard {

struct EngineStats {
  const char* strategy = "SystemLoopback";
  std::uint64_t sources = 0;
  std::uint64_t capturedFramesPerSecond = 0;
  std::uint64_t sentFramesPerSecond = 0;
  std::uint64_t queueMs = 0;
  std::uint64_t underruns = 0;
  std::uint64_t jitterDrops = 0;
  std::uint64_t transportDrops = 0;
  std::uint64_t discontinuities = 0;
  std::uint64_t timerResyncs = 0;
  std::uint64_t gateCloses = 0;
};

}
