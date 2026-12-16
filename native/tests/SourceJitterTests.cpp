#include "audio/engine/SourceJitter.hpp"

#include <doctest/doctest.h>

#include <algorithm>
#include <cmath>
#include <vector>

using namespace shareguard;

namespace {

constexpr size_t kPacket = static_cast<size_t>(kPacketFrames);

class Producer {
 public:
  explicit Producer(double rateScale = 1.0) : rateScale_(rateScale) {}

  void advance(AudioRingBuffer& ring, double milliseconds, size_t chunkFrames) {
    owed_ += kCanonicalRate * rateScale_ * milliseconds / 1000.0;
    while (owed_ >= static_cast<double>(chunkFrames)) {
      std::vector<float> chunk(chunkFrames * 2);
      for (size_t frame = 0; frame < chunkFrames; ++frame) {
        const auto value = static_cast<float>(next_++ % 1000) / 1000.0f;
        chunk[frame * 2] = value;
        chunk[frame * 2 + 1] = value;
      }
      ring.push(chunk.data(), chunkFrames);
      owed_ -= static_cast<double>(chunkFrames);
    }
  }

 private:
  double rateScale_;
  double owed_ = 0.0;
  std::uint64_t next_ = 0;
};

struct Run {
  std::uint64_t underruns = 0;
  std::uint64_t dropped = 0;
  std::int64_t drift = 0;
  size_t maxFill = 0;
  size_t silentPackets = 0;
};

Run simulate(double rateScale, size_t chunkFrames, double seconds, double chunkPeriodMs) {
  AudioRingBuffer ring(48000);
  SourceJitter jitter;
  Producer producer(rateScale);
  std::vector<float> packet(kPacket * 2);
  Run run;
  const int ticks = static_cast<int>(seconds * 50);
  const int stepsPerTick = static_cast<int>(20.0 / chunkPeriodMs);
  for (int tick = 0; tick < ticks; ++tick) {
    for (int step = 0; step < stepsPerTick; ++step) producer.advance(ring, chunkPeriodMs, chunkFrames);
    run.maxFill = std::max(run.maxFill, ring.available());
    if (!jitter.read(ring, packet.data()) && tick > 5) ++run.silentPackets;
  }
  run.underruns = jitter.underruns();
  run.dropped = jitter.droppedFrames();
  run.drift = jitter.driftFrames();
  return run;
}

}

TEST_SUITE("source jitter") {
  TEST_CASE("a steady 10 ms capture plays without gaps once primed") {
    const Run run = simulate(1.0, 480, 30.0, 10.0);
    CHECK(run.underruns == 0);
    CHECK(run.dropped == 0);
    CHECK(run.silentPackets == 0);
  }

  TEST_CASE("a capture clock 0.1 percent fast is absorbed without dropping audio") {
    const Run run = simulate(1.001, 480, 120.0, 10.0);
    CHECK(run.underruns == 0);
    CHECK(run.dropped == 0);
    CHECK(run.drift > 0);
    CHECK(run.maxFill < kJitterTargetFrames + kPacket + 2400);
  }

  TEST_CASE("a capture clock 0.1 percent slow is absorbed without underruns") {
    const Run run = simulate(0.999, 480, 120.0, 10.0);
    CHECK(run.underruns == 0);
    CHECK(run.drift < 0);
  }

  TEST_CASE("a burst after a stall is trimmed back to the target latency") {
    AudioRingBuffer ring(48000);
    SourceJitter jitter;
    std::vector<float> chunk(kPacket * 2 * 10, 0.25f);
    std::vector<float> packet(kPacket * 2);
    ring.push(chunk.data(), kPacket * 10);

    CHECK(jitter.read(ring, packet.data()));
    CHECK(jitter.droppedFrames() > 0);
    CHECK(ring.available() <= kJitterTargetFrames);
  }

  TEST_CASE("a source that goes quiet fades out, then waits for the target before playing again") {
    AudioRingBuffer ring(48000);
    SourceJitter jitter;
    std::vector<float> chunk(kPacket * 2 * 2 + kPacket, 0.5f);
    std::vector<float> packet(kPacket * 2);
    ring.push(chunk.data(), kPacket + kJitterTargetFrames + kPacket / 2);

    CHECK(jitter.read(ring, packet.data()));
    CHECK(jitter.read(ring, packet.data()));
    CHECK(jitter.underruns() == 0);
    CHECK(jitter.read(ring, packet.data()));
    CHECK(jitter.underruns() == 1);
    CHECK(std::abs(packet[(kPacket / 2 - 1) * 2]) < 0.05f);
    CHECK(packet[(kPacket / 2 + 10) * 2] == 0.0f);

    ring.push(chunk.data(), kPacket);
    CHECK_FALSE(jitter.read(ring, packet.data()));
  }
}
