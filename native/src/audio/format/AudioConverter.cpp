#include "audio/format/AudioConverter.hpp"

#include "audio/format/AudioFrame.hpp"

#include <algorithm>
#include <cstring>

namespace shareguard {
namespace {

bool audioGuid(const GUID& guid, unsigned long format) {
  const GUID pcm = {format, 0x0000, 0x0010, {0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71}};
  return IsEqualGUID(guid, pcm);
}

}

bool AudioConverter::prepare(const WAVEFORMATEX* format, std::string& error) {
  reset();
  sourceRate_ = 0;
  if (format == nullptr) {
    error = "Audio format is missing.";
    return false;
  }
  sourceRate_ = static_cast<int>(format->nSamplesPerSec);
  sourceChannels_ = format->nChannels;
  containerBits_ = format->wBitsPerSample;
  blockAlign_ = format->nBlockAlign;
  isFloat_ = false;
  if (sourceChannels_ <= 0 || sourceRate_ <= 0 || blockAlign_ <= 0) {
    error = "Audio format is invalid.";
    sourceRate_ = 0;
    return false;
  }

  if (format->wFormatTag == WAVE_FORMAT_PCM && (containerBits_ == 16 || containerBits_ == 24 || containerBits_ == 32)) {
    isFloat_ = false;
  } else if (format->wFormatTag == WAVE_FORMAT_IEEE_FLOAT && containerBits_ == 32) {
    isFloat_ = true;
  } else if (format->wFormatTag == WAVE_FORMAT_EXTENSIBLE && format->cbSize >= 22) {
    const auto* extensible = reinterpret_cast<const WAVEFORMATEXTENSIBLE*>(format);
    if (audioGuid(extensible->SubFormat, 0x00000003) && format->wBitsPerSample == 32) {
      isFloat_ = true;
    } else if (audioGuid(extensible->SubFormat, 0x00000001) &&
               (format->wBitsPerSample == 16 || format->wBitsPerSample == 24 || format->wBitsPerSample == 32)) {
      isFloat_ = false;
    } else {
      error = "Unsupported extensible audio format.";
      sourceRate_ = 0;
      return false;
    }
  } else {
    error = "Unsupported audio format.";
    sourceRate_ = 0;
    return false;
  }
  std::uint32_t mask = 0;
  if (format->wFormatTag == WAVE_FORMAT_EXTENSIBLE) {
    mask = reinterpret_cast<const WAVEFORMATEXTENSIBLE*>(format)->dwChannelMask;
  }
  downmix_ = stereoDownmix(sourceChannels_, mask);
  resampler_.configure(sourceRate_, kCanonicalRate);
  return true;
}

void AudioConverter::reset() {
  resampler_.reset();
  stereo_.clear();
}

float AudioConverter::readSample(const uint8_t* frame, int channel) const {
  const int stride = containerBits_ / 8;
  const uint8_t* sample = frame + channel * stride;
  if (isFloat_) {
    float value = 0.0f;
    std::memcpy(&value, sample, sizeof(value));
    return value;
  }
  if (containerBits_ == 16) {
    int16_t value = 0;
    std::memcpy(&value, sample, sizeof(value));
    return static_cast<float>(value) / 32768.0f;
  }
  if (containerBits_ == 24) {
    int32_t value = sample[0] | (sample[1] << 8) | (sample[2] << 16);
    if (value & 0x800000) {
      value |= ~0xFFFFFF;
    }
    return static_cast<float>(value) / 8388608.0f;
  }
  int32_t value = 0;
  std::memcpy(&value, sample, sizeof(value));
  return static_cast<float>(value) / 2147483648.0f;
}

void AudioConverter::convert(const BYTE* data, UINT32 frames, bool silent, std::vector<float>& interleavedStereo) {
  if (sourceRate_ == 0 || frames == 0) {
    return;
  }
  stereo_.assign(static_cast<size_t>(frames) * 2, 0.0f);
  if (!silent && data != nullptr) {
    const auto* bytes = reinterpret_cast<const uint8_t*>(data);
    for (UINT32 frame = 0; frame < frames; ++frame) {
      const uint8_t* frameBytes = bytes + static_cast<size_t>(frame) * static_cast<size_t>(blockAlign_);
      float left = 0.0f;
      float right = 0.0f;
      for (int channel = 0; channel < sourceChannels_; ++channel) {
        const StereoGain gain = downmix_[static_cast<size_t>(channel)];
        if (gain.left == 0.0f && gain.right == 0.0f) continue;
        const float sample = readSample(frameBytes, channel);
        left += sample * gain.left;
        right += sample * gain.right;
      }
      stereo_[static_cast<size_t>(frame) * 2] = left;
      stereo_[static_cast<size_t>(frame) * 2 + 1] = right;
    }
  }
  resampler_.process(stereo_.data(), frames, interleavedStereo);
}

}
