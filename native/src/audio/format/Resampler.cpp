#include "audio/format/Resampler.hpp"

#include <algorithm>
#include <cmath>
#include <numbers>

namespace shareguard {
namespace {

constexpr int kZeroCrossings = 16;
constexpr int kTableResolution = 512;
constexpr double kKaiserBeta = 8.6;

double besselI0(double value) {
  double sum = 1.0;
  double term = 1.0;
  for (int k = 1; k < 32; ++k) {
    term *= (value / (2.0 * k)) * (value / (2.0 * k));
    sum += term;
  }
  return sum;
}

}

void Resampler::configure(int inputRate, int outputRate) {
  inputRate_ = inputRate;
  outputRate_ = outputRate;
  reset();
  if (inputRate <= 0 || outputRate <= 0 || inputRate == outputRate) return;
  step_ = static_cast<double>(inputRate) / outputRate;
  cutoff_ = std::min(1.0, 1.0 / step_) * 0.94;
  halfWidth_ = static_cast<int>(std::ceil(kZeroCrossings / cutoff_));
  table_.assign(static_cast<size_t>(halfWidth_ * kTableResolution + 2), 0.0f);
  const double norm = besselI0(kKaiserBeta);
  for (size_t index = 0; index < table_.size(); ++index) {
    const double distance = static_cast<double>(index) / kTableResolution;
    if (distance >= halfWidth_) continue;
    const double x = distance * cutoff_;
    const double sinc = distance == 0.0 ? 1.0 : std::sin(std::numbers::pi * x) / (std::numbers::pi * x);
    const double ratio = distance / halfWidth_;
    const double window = besselI0(kKaiserBeta * std::sqrt(1.0 - ratio * ratio)) / norm;
    table_[index] = static_cast<float>(cutoff_ * sinc * window);
  }
  history_.assign(static_cast<size_t>(halfWidth_) * 2 * 2, 0.0f);
  position_ = static_cast<double>(halfWidth_);
}

void Resampler::reset() {
  std::fill(history_.begin(), history_.end(), 0.0f);
  position_ = static_cast<double>(halfWidth_);
}

float Resampler::tap(double distance) const {
  const double scaled = std::abs(distance) * kTableResolution;
  const size_t index = static_cast<size_t>(scaled);
  if (index + 1 >= table_.size()) return 0.0f;
  const float fraction = static_cast<float>(scaled - static_cast<double>(index));
  return table_[index] + (table_[index + 1] - table_[index]) * fraction;
}

void Resampler::process(const float* interleavedStereo, size_t frames, std::vector<float>& output) {
  if (passthrough() || table_.empty()) {
    output.insert(output.end(), interleavedStereo, interleavedStereo + frames * 2);
    return;
  }
  history_.insert(history_.end(), interleavedStereo, interleavedStereo + frames * 2);
  const size_t available = history_.size() / 2;
  while (position_ + halfWidth_ < static_cast<double>(available)) {
    const auto center = static_cast<ptrdiff_t>(std::floor(position_));
    const double fraction = position_ - static_cast<double>(center);
    float left = 0.0f;
    float right = 0.0f;
    for (ptrdiff_t offset = 1 - halfWidth_; offset <= halfWidth_; ++offset) {
      const size_t frame = static_cast<size_t>(center + offset);
      const float weight = tap(static_cast<double>(offset) - fraction);
      left += history_[frame * 2] * weight;
      right += history_[frame * 2 + 1] * weight;
    }
    output.push_back(left);
    output.push_back(right);
    position_ += step_;
  }
  const auto keepFrom = static_cast<size_t>(std::max<ptrdiff_t>(0, static_cast<ptrdiff_t>(position_) - halfWidth_));
  history_.erase(history_.begin(), history_.begin() + static_cast<ptrdiff_t>(keepFrom * 2));
  position_ -= static_cast<double>(keepFrom);
}

}
