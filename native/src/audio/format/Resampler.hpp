#pragma once

#include <vector>

namespace shareguard {

class Resampler {
 public:
  void configure(int inputRate, int outputRate);
  void process(const float* interleavedStereo, size_t frames, std::vector<float>& output);
  void reset();
  bool passthrough() const { return inputRate_ == outputRate_; }

 private:
  float tap(double distance) const;

  int inputRate_ = 0;
  int outputRate_ = 0;
  double step_ = 1.0;
  double cutoff_ = 1.0;
  int halfWidth_ = 0;
  std::vector<float> table_;
  std::vector<float> history_;
  double position_ = 0.0;
};

}
