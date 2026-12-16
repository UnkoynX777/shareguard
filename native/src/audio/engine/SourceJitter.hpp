#pragma once

#include "audio/buffer/AudioRingBuffer.hpp"
#include "audio/format/AudioFrame.hpp"

#include <cstddef>
#include <cstdint>
#include <vector>

namespace shareguard {

constexpr size_t kJitterTargetFrames = kCanonicalRate / 50;

class SourceJitter {
 public:
  explicit SourceJitter(size_t targetFrames = kJitterTargetFrames);

  bool read(AudioRingBuffer& ring, float* packet);
  std::uint64_t underruns() const { return underruns_; }
  std::uint64_t droppedFrames() const { return dropped_; }
  std::int64_t driftFrames() const { return drift_; }

 private:
  void stretch(size_t take, float* packet) const;

  size_t target_;
  bool primed_ = false;
  double smoothedFill_ = 0.0;
  std::vector<float> scratch_;
  std::uint64_t underruns_ = 0;
  std::uint64_t dropped_ = 0;
  std::int64_t drift_ = 0;
};

}
