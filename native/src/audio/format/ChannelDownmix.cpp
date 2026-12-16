#include "audio/format/ChannelDownmix.hpp"

#include <windows.h>

#include <mmreg.h>

#include <array>
#include <bit>

namespace shareguard {
namespace {

constexpr float kHalfPower = 0.70710678f;

struct SpeakerGain {
  std::uint32_t bit;
  StereoGain gain;
};

constexpr std::array<SpeakerGain, 18> kSpeakers = {{
    {SPEAKER_FRONT_LEFT, {1.0f, 0.0f}},
    {SPEAKER_FRONT_RIGHT, {0.0f, 1.0f}},
    {SPEAKER_FRONT_CENTER, {kHalfPower, kHalfPower}},
    {SPEAKER_LOW_FREQUENCY, {0.0f, 0.0f}},
    {SPEAKER_BACK_LEFT, {kHalfPower, 0.0f}},
    {SPEAKER_BACK_RIGHT, {0.0f, kHalfPower}},
    {SPEAKER_FRONT_LEFT_OF_CENTER, {1.0f, 0.0f}},
    {SPEAKER_FRONT_RIGHT_OF_CENTER, {0.0f, 1.0f}},
    {SPEAKER_BACK_CENTER, {0.5f, 0.5f}},
    {SPEAKER_SIDE_LEFT, {kHalfPower, 0.0f}},
    {SPEAKER_SIDE_RIGHT, {0.0f, kHalfPower}},
    {SPEAKER_TOP_CENTER, {0.5f, 0.5f}},
    {SPEAKER_TOP_FRONT_LEFT, {kHalfPower, 0.0f}},
    {SPEAKER_TOP_FRONT_CENTER, {0.5f, 0.5f}},
    {SPEAKER_TOP_FRONT_RIGHT, {0.0f, kHalfPower}},
    {SPEAKER_TOP_BACK_LEFT, {0.5f, 0.0f}},
    {SPEAKER_TOP_BACK_CENTER, {0.35355339f, 0.35355339f}},
    {SPEAKER_TOP_BACK_RIGHT, {0.0f, 0.5f}},
}};

}

std::uint32_t defaultChannelMask(int channels) {
  switch (channels) {
    case 1:
      return 0x4;
    case 2:
      return 0x3;
    case 3:
      return 0x7;
    case 4:
      return 0x33;
    case 5:
      return 0x37;
    case 6:
      return 0x3F;
    case 7:
      return 0x13F;
    case 8:
      return 0x63F;
    default:
      return 0;
  }
}

std::vector<StereoGain> stereoDownmix(int channels, std::uint32_t channelMask) {
  std::vector<StereoGain> gains(static_cast<size_t>(channels > 0 ? channels : 0));
  if (channels == 1) {
    gains[0] = {1.0f, 1.0f};
    return gains;
  }
  if (channelMask == 0 || std::popcount(channelMask) > channels) channelMask = defaultChannelMask(channels);
  if (channelMask == 0) {
    if (channels >= 2) {
      gains[0] = {1.0f, 0.0f};
      gains[1] = {0.0f, 1.0f};
    }
    return gains;
  }
  size_t channel = 0;
  for (const SpeakerGain& speaker : kSpeakers) {
    if (channel >= gains.size()) break;
    if ((channelMask & speaker.bit) != 0) gains[channel++] = speaker.gain;
  }
  return gains;
}

}
