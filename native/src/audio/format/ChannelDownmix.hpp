#pragma once

#include <cstdint>
#include <vector>

namespace shareguard {

struct StereoGain {
  float left = 0.0f;
  float right = 0.0f;
};

std::uint32_t defaultChannelMask(int channels);
std::vector<StereoGain> stereoDownmix(int channels, std::uint32_t channelMask);

}
