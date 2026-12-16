#include "audio/engine/PacketTimer.hpp"

#include <timeapi.h>

#include <algorithm>
#include <thread>

namespace shareguard {
namespace {

constexpr int kMaxCatchUpPackets = 5;

}

PacketTimer::PacketTimer(std::chrono::milliseconds period) : period_(period), next_(Clock::now() + period) {
  timer_ = CreateWaitableTimerExW(nullptr, nullptr, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, TIMER_ALL_ACCESS);
  if (timer_ == nullptr) {
    raisedResolution_ = timeBeginPeriod(1) == TIMERR_NOERROR;
    timer_ = CreateWaitableTimerExW(nullptr, nullptr, 0, TIMER_ALL_ACCESS);
  }
}

PacketTimer::~PacketTimer() {
  if (timer_ != nullptr) CloseHandle(timer_);
  if (raisedResolution_) timeEndPeriod(1);
}

int PacketTimer::waitForPackets(std::stop_token stop) {
  const auto remaining = next_ - Clock::now();
  if (remaining > std::chrono::nanoseconds::zero() && !stop.stop_requested()) {
    if (timer_ != nullptr) {
      LARGE_INTEGER due{};
      due.QuadPart =
          -std::max<LONGLONG>(1, std::chrono::duration_cast<std::chrono::nanoseconds>(remaining).count() / 100);
      SetWaitableTimer(timer_, &due, 0, nullptr, nullptr, FALSE);
      WaitForSingleObject(timer_, static_cast<DWORD>(period_.count() / 1'000'000 * 4));
    } else {
      std::this_thread::sleep_until(next_);
    }
  }
  const auto now = Clock::now();
  int due = 0;
  while (next_ <= now && due < kMaxCatchUpPackets) {
    next_ += period_;
    ++due;
  }
  if (next_ <= now) {
    next_ = now + period_;
    ++resyncs_;
  }
  return due;
}

}
