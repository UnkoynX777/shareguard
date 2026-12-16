#pragma once

#include <chrono>
#include <cstdint>
#include <stop_token>

#include <windows.h>

namespace shareguard {

class PacketTimer {
 public:
  explicit PacketTimer(std::chrono::milliseconds period);
  ~PacketTimer();

  PacketTimer(const PacketTimer&) = delete;
  PacketTimer& operator=(const PacketTimer&) = delete;

  int waitForPackets(std::stop_token stop);
  std::uint64_t resyncs() const { return resyncs_; }

 private:
  using Clock = std::chrono::steady_clock;

  std::chrono::nanoseconds period_;
  Clock::time_point next_;
  HANDLE timer_ = nullptr;
  bool raisedResolution_ = false;
  std::uint64_t resyncs_ = 0;
};

}
