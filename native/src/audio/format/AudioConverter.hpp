#pragma once

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>

#include <mmreg.h>

#include "audio/format/ChannelDownmix.hpp"
#include "audio/format/Resampler.hpp"

#include <cstdint>
#include <string>
#include <vector>

namespace shareguard {

class AudioConverter {
 public:
  bool prepare(const WAVEFORMATEX* format, std::string& error);
  void convert(const BYTE* data, UINT32 frames, bool silent, std::vector<float>& interleavedStereo);
  void reset();

 private:
  float readSample(const uint8_t* frame, int channel) const;

  int sourceRate_ = 0;
  int sourceChannels_ = 0;
  int containerBits_ = 0;
  int blockAlign_ = 0;
  bool isFloat_ = false;
  std::vector<StereoGain> downmix_;
  std::vector<float> stereo_;
  Resampler resampler_;
};

}
