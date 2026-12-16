#include "audio/buffer/AudioRingBuffer.hpp"

#include <doctest/doctest.h>

#include <vector>

using namespace shareguard;

namespace {

class RampWriter {
 public:
  explicit RampWriter(AudioRingBuffer& ring) : ring_(ring) {}

  void push(int frames) {
    std::vector<float> chunk(static_cast<size_t>(frames) * 2);
    for (int frame = 0; frame < frames; ++frame) {
      chunk[static_cast<size_t>(frame) * 2] = static_cast<float>(next_);
      chunk[static_cast<size_t>(frame) * 2 + 1] = static_cast<float>(next_);
      ++next_;
    }
    ring_.push(chunk.data(), static_cast<size_t>(frames));
  }

 private:
  AudioRingBuffer& ring_;
  int next_ = 0;
};

}

TEST_CASE("a short pull returns only the frames that exist") {
  AudioRingBuffer ring(8000);
  RampWriter writer(ring);
  writer.push(480);

  std::vector<float> block(960 * 2, -1.0f);
  REQUIRE(ring.pull(block.data(), 960) == 480);
  for (int frame = 0; frame < 480; ++frame) CHECK(block[static_cast<size_t>(frame) * 2] == static_cast<float>(frame));
}

TEST_CASE("uneven writes come out as contiguous packets without padding") {
  AudioRingBuffer ring(8000);
  RampWriter writer(ring);
  writer.push(480);
  std::vector<float> discard(480 * 2);
  ring.pull(discard.data(), 480);

  const int chunks[] = {480, 480, 240, 720, 960};
  size_t chunk = 0;
  std::vector<float> output;
  while (output.size() < 960 * 2 * 2) {
    if (ring.available() < 960) {
      REQUIRE(chunk < std::size(chunks));
      writer.push(chunks[chunk++]);
      continue;
    }
    std::vector<float> block(960 * 2);
    REQUIRE(ring.pull(block.data(), 960) == 960);
    output.insert(output.end(), block.begin(), block.end());
  }

  for (int frame = 0; frame < 1920; ++frame) {
    CHECK(output[static_cast<size_t>(frame) * 2] == static_cast<float>(frame + 480));
  }
}

TEST_CASE("overflow drops the oldest frames and counts them") {
  AudioRingBuffer ring(1000);
  RampWriter writer(ring);
  writer.push(800);
  writer.push(400);

  CHECK(ring.available() == 1000);
  CHECK(ring.droppedFrames() == 200);
  std::vector<float> first(2);
  ring.pull(first.data(), 1);
  CHECK(first[0] == 200.0f);
}
