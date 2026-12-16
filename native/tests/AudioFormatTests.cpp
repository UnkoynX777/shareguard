#include "audio/format/AudioConverter.hpp"
#include "audio/format/ChannelDownmix.hpp"
#include "audio/format/Resampler.hpp"

#include <doctest/doctest.h>

#include <algorithm>
#include <cmath>
#include <numbers>
#include <vector>

using namespace shareguard;

namespace {

WAVEFORMATEXTENSIBLE floatFormat(int channels, int rate, DWORD mask) {
  WAVEFORMATEXTENSIBLE format{};
  format.Format.wFormatTag = WAVE_FORMAT_EXTENSIBLE;
  format.Format.nChannels = static_cast<WORD>(channels);
  format.Format.nSamplesPerSec = static_cast<DWORD>(rate);
  format.Format.wBitsPerSample = 32;
  format.Format.nBlockAlign = static_cast<WORD>(channels * 4);
  format.Format.nAvgBytesPerSec = static_cast<DWORD>(rate * channels * 4);
  format.Format.cbSize = 22;
  format.Samples.wValidBitsPerSample = 32;
  format.dwChannelMask = mask;
  format.SubFormat = {WAVE_FORMAT_IEEE_FLOAT, 0x0000, 0x0010, {0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71}};
  return format;
}

std::vector<float> sine(int rate, double frequency, size_t frames, float amplitude = 0.5f) {
  std::vector<float> stereo(frames * 2);
  for (size_t frame = 0; frame < frames; ++frame) {
    const auto value = static_cast<float>(amplitude * std::sin(2.0 * std::numbers::pi * frequency * frame / rate));
    stereo[frame * 2] = value;
    stereo[frame * 2 + 1] = value;
  }
  return stereo;
}

double toneLevel(const std::vector<float>& stereo, int rate, double frequency, size_t skipFrames) {
  double real = 0.0;
  double imaginary = 0.0;
  const size_t frames = stereo.size() / 2;
  for (size_t frame = skipFrames; frame < frames; ++frame) {
    const double phase = 2.0 * std::numbers::pi * frequency * static_cast<double>(frame) / rate;
    real += stereo[frame * 2] * std::cos(phase);
    imaginary += stereo[frame * 2] * std::sin(phase);
  }
  return 2.0 * std::hypot(real, imaginary) / static_cast<double>(frames - skipFrames);
}

std::vector<float> resampleInChunks(int from, int to, const std::vector<float>& input, size_t chunk) {
  Resampler resampler;
  resampler.configure(from, to);
  std::vector<float> output;
  for (size_t start = 0; start < input.size() / 2; start += chunk) {
    const size_t frames = std::min(chunk, input.size() / 2 - start);
    resampler.process(input.data() + start * 2, frames, output);
  }
  return output;
}

}

TEST_SUITE("channel downmix") {
  TEST_CASE("5.1 keeps the center channel in both sides and drops the LFE") {
    const auto gains = stereoDownmix(6, 0x3F);
    REQUIRE(gains.size() == 6);
    CHECK(gains[2].left == doctest::Approx(0.7071).epsilon(0.001));
    CHECK(gains[2].right == doctest::Approx(0.7071).epsilon(0.001));
    CHECK(gains[3].left == 0.0f);
    CHECK(gains[3].right == 0.0f);
    CHECK(gains[4].left > 0.0f);
    CHECK(gains[4].right == 0.0f);
  }

  TEST_CASE("7.1 maps the side channels to their own side") {
    const auto gains = stereoDownmix(8, 0x63F);
    REQUIRE(gains.size() == 8);
    CHECK(gains[6].left > 0.0f);
    CHECK(gains[6].right == 0.0f);
    CHECK(gains[7].left == 0.0f);
    CHECK(gains[7].right > 0.0f);
  }

  TEST_CASE("mono plays on both sides and a missing mask uses the layout for the channel count") {
    const auto mono = stereoDownmix(1, 0);
    CHECK(mono[0].left == 1.0f);
    CHECK(mono[0].right == 1.0f);
    const auto surround = stereoDownmix(6, 0);
    CHECK(surround[2].left > 0.0f);
    CHECK(surround[2].right > 0.0f);
  }

  TEST_CASE("the center channel of a 5.1 mix reaches the stereo output") {
    WAVEFORMATEXTENSIBLE format = floatFormat(6, 48000, 0x3F);
    AudioConverter converter;
    std::string error;
    REQUIRE(converter.prepare(&format.Format, error));

    constexpr int kFrames = 4800;
    std::vector<float> input(static_cast<size_t>(kFrames) * 6, 0.0f);
    for (int frame = 0; frame < kFrames; ++frame) input[static_cast<size_t>(frame) * 6 + 2] = 0.5f;
    std::vector<float> output;
    converter.convert(reinterpret_cast<const BYTE*>(input.data()), kFrames, false, output);

    REQUIRE(output.size() == static_cast<size_t>(kFrames) * 2);
    CHECK(output[100] == doctest::Approx(0.3536).epsilon(0.001));
    CHECK(output[101] == doctest::Approx(0.3536).epsilon(0.001));
  }
}

TEST_SUITE("resampler") {
  TEST_CASE("44.1 kHz becomes 48 kHz with the same tone, level, and length") {
    const auto input = sine(44100, 1000.0, 44100);
    const auto output = resampleInChunks(44100, 48000, input, 441);
    const double frames = static_cast<double>(output.size() / 2);
    CHECK(frames == doctest::Approx(48000).epsilon(0.002));
    CHECK(toneLevel(output, 48000, 1000.0, 480) == doctest::Approx(0.5).epsilon(0.01));
  }

  TEST_CASE("output does not depend on how the input is split into packets") {
    const auto input = sine(44100, 3000.0, 22050);
    const auto small = resampleInChunks(44100, 48000, input, 97);
    const auto large = resampleInChunks(44100, 48000, input, 4410);
    const size_t common = std::min(small.size(), large.size());
    REQUIRE(common > 40000);
    for (size_t index = 0; index < common; ++index)
      REQUIRE(small[index] == doctest::Approx(large[index]).epsilon(1e-5));
  }

  TEST_CASE("downsampling removes content above the new Nyquist frequency") {
    const auto input = sine(96000, 30000.0, 96000);
    const auto output = resampleInChunks(96000, 48000, input, 960);
    const double aliased = toneLevel(output, 48000, 18000.0, 960);
    CHECK(20.0 * std::log10(aliased / 0.5) < -60.0);
  }

  TEST_CASE("48 kHz passes through unchanged") {
    const auto input = sine(48000, 440.0, 960);
    CHECK(resampleInChunks(48000, 48000, input, 960) == input);
  }
}
