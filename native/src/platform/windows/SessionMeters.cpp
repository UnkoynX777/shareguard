#include "platform/windows/SessionMeters.hpp"

#include <windows.h>

#include <audiopolicy.h>
#include <endpointvolume.h>
#include <mmdeviceapi.h>

#include <wrl/client.h>

#include <algorithm>
#include <utility>
#include <vector>

namespace shareguard {

using Microsoft::WRL::ComPtr;

namespace {

constexpr int kRefreshEvery = 8;

}

struct SessionMeters::State {
  ComPtr<IMMDeviceEnumerator> enumerator;
  std::vector<std::pair<std::uint32_t, ComPtr<IAudioMeterInformation>>> meters;
  int calls = 0;

  void refresh() {
    meters.clear();
    if (!enumerator &&
        FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, IID_PPV_ARGS(&enumerator)))) {
      return;
    }
    ComPtr<IMMDeviceCollection> devices;
    if (FAILED(enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, &devices))) return;
    UINT count = 0;
    devices->GetCount(&count);
    for (UINT index = 0; index < count; ++index) {
      ComPtr<IMMDevice> device;
      ComPtr<IAudioSessionManager2> manager;
      ComPtr<IAudioSessionEnumerator> sessions;
      if (FAILED(devices->Item(index, &device)) ||
          FAILED(device->Activate(__uuidof(IAudioSessionManager2), CLSCTX_ALL, nullptr, &manager)) ||
          FAILED(manager->GetSessionEnumerator(&sessions))) {
        continue;
      }
      int sessionCount = 0;
      sessions->GetCount(&sessionCount);
      for (int item = 0; item < sessionCount; ++item) {
        ComPtr<IAudioSessionControl> session;
        ComPtr<IAudioSessionControl2> control2;
        ComPtr<IAudioMeterInformation> meter;
        DWORD pid = 0;
        if (FAILED(sessions->GetSession(item, &session)) || FAILED(session.As(&control2)) ||
            FAILED(control2->GetProcessId(&pid)) || pid == 0 || FAILED(session.As(&meter))) {
          continue;
        }
        meters.emplace_back(pid, meter);
      }
    }
  }
};

SessionMeters::SessionMeters() : state_(std::make_unique<State>()) {}

SessionMeters::~SessionMeters() = default;

std::unordered_map<std::uint32_t, float> SessionMeters::peaks() {
  if (state_->calls++ % kRefreshEvery == 0) state_->refresh();
  std::unordered_map<std::uint32_t, float> result;
  for (const auto& [pid, meter] : state_->meters) {
    float peak = 0.0f;
    if (FAILED(meter->GetPeakValue(&peak))) continue;
    float& current = result[pid];
    current = std::max(current, peak);
  }
  return result;
}

}
