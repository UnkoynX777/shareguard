#include "audio/format/AudioConverter.hpp"

#include <doctest/doctest.h>

#include <algorithm>
#include <cmath>
#include <vector>

using namespace shareguard;

TEST_SUITE("known defects") {
  TEST_CASE("the center channel of a 5.1 mix reaches the stereo output" * doctest::should_fail()) {
    WAVEFORMATEXTENSIBLE format{};
    format.Format.wFormatTag = WAVE_FORMAT_EXTENSIBLE;
    format.Format.nChannels = 6;
    format.Format.nSamplesPerSec = 48000;
    format.Format.wBitsPerSample = 32;
    format.Format.nBlockAlign = 6 * 4;
    format.Format.nAvgBytesPerSec = 48000 * 6 * 4;
    format.Format.cbSize = 22;
    format.Samples.wValidBitsPerSample = 32;
    format.dwChannelMask = 0x3F;
    format.SubFormat = {WAVE_FORMAT_IEEE_FLOAT, 0x0000, 0x0010, {0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71}};

    AudioConverter converter;
    std::string error;
    REQUIRE(converter.prepare(&format.Format, error));

    constexpr int kFrames = 4800;
    constexpr int kCenterChannel = 2;
    std::vector<float> input(static_cast<size_t>(kFrames) * 6, 0.0f);
    for (int frame = 0; frame < kFrames; ++frame) input[static_cast<size_t>(frame) * 6 + kCenterChannel] = 0.5f;
    std::vector<float> output;
    converter.convert(reinterpret_cast<const BYTE*>(input.data()), kFrames, false, output);

    REQUIRE_FALSE(output.empty());
    float peak = 0.0f;
    for (const float sample : output) peak = std::max(peak, std::fabs(sample));
    CHECK(peak > 0.25f);
  }
}
