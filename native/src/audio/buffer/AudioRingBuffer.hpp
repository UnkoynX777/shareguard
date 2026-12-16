#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <mutex>
#include <vector>

namespace shareguard {

class AudioRingBuffer {
 public:
  explicit AudioRingBuffer(size_t capacityFrames = 24000);

  void push(const float* interleavedStereo, size_t frames);
  size_t pull(float* interleavedStereo, size_t frames);
  size_t available() const;
  std::uint64_t droppedFrames() const { return droppedFrames_.load(); }
  void clear();

 private:
  mutable std::mutex mutex_;
  std::vector<float> data_;
  size_t capacityFrames_ = 0;
  size_t readFrame_ = 0;
  size_t availableFrames_ = 0;
  std::atomic<std::uint64_t> droppedFrames_{0};
};

}
