#include "audio/engine/SourceJitter.hpp"

#include <algorithm>

namespace shareguard {
namespace {

constexpr size_t kPacket = static_cast<size_t>(kPacketFrames);
constexpr size_t kOverflowFrames = kCanonicalRate / 10;
constexpr double kDriftBandFrames = kCanonicalRate / 100.0;
constexpr double kSmoothing = 0.02;
constexpr size_t kFadeFrames = 48;

}

SourceJitter::SourceJitter(size_t targetFrames) : target_(targetFrames), scratch_((kPacket + 1) * 2) {}

bool SourceJitter::read(AudioRingBuffer& ring, float* packet) {
  std::fill(packet, packet + kPacket * 2, 0.0f);
  size_t fill = ring.available();
  if (!primed_) {
    if (fill < target_ + kPacket) return false;
    primed_ = true;
    smoothedFill_ = static_cast<double>(fill);
  }

  if (fill > target_ + kPacket + kOverflowFrames) {
    const size_t excess = fill - target_ - kPacket;
    while (fill > target_ + kPacket) {
      const size_t chunk = std::min(fill - target_ - kPacket, kPacket);
      ring.pull(scratch_.data(), chunk);
      fill -= chunk;
    }
    dropped_ += excess;
    smoothedFill_ = static_cast<double>(fill);
  }

  if (fill < kPacket) {
    const size_t got = ring.pull(packet, fill);
    for (size_t frame = got > kFadeFrames ? got - kFadeFrames : 0; frame < got; ++frame) {
      const float gain = static_cast<float>(got - frame) / static_cast<float>(kFadeFrames + 1);
      packet[frame * 2] *= gain;
      packet[frame * 2 + 1] *= gain;
    }
    primed_ = false;
    ++underruns_;
    return got > 0;
  }

  smoothedFill_ += (static_cast<double>(fill) - smoothedFill_) * kSmoothing;
  const double setpoint = static_cast<double>(target_ + kPacket) + kDriftBandFrames / 2.0;
  size_t take = kPacket;
  if (smoothedFill_ > setpoint + kDriftBandFrames && fill > kPacket) {
    take = kPacket + 1;
  } else if (smoothedFill_ < setpoint - kDriftBandFrames) {
    take = kPacket - 1;
  }
  if (take == kPacket) {
    ring.pull(packet, kPacket);
  } else {
    ring.pull(scratch_.data(), take);
    stretch(take, packet);
    drift_ += static_cast<std::int64_t>(take) - static_cast<std::int64_t>(kPacket);
  }
  return true;
}

void SourceJitter::stretch(size_t take, float* packet) const {
  const double step = static_cast<double>(take - 1) / static_cast<double>(kPacket - 1);
  for (size_t frame = 0; frame < kPacket; ++frame) {
    const double position = static_cast<double>(frame) * step;
    const auto index = static_cast<size_t>(position);
    const size_t next = std::min(index + 1, take - 1);
    const auto fraction = static_cast<float>(position - static_cast<double>(index));
    for (size_t channel = 0; channel < 2; ++channel) {
      const float current = scratch_[index * 2 + channel];
      packet[frame * 2 + channel] = current + (scratch_[next * 2 + channel] - current) * fraction;
    }
  }
}

}
