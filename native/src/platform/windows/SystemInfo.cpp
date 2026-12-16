#include "platform/windows/SystemInfo.hpp"

#include <windows.h>

#include <mmdeviceapi.h>
#include <wrl/client.h>

namespace shareguard {

bool remoteSession() { return GetSystemMetrics(SM_REMOTESESSION) != 0; }

bool hasActiveRenderEndpoint() {
  const HRESULT init = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
  bool found = false;
  {
    Microsoft::WRL::ComPtr<IMMDeviceEnumerator> enumerator;
    Microsoft::WRL::ComPtr<IMMDeviceCollection> devices;
    UINT count = 0;
    if (SUCCEEDED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, IID_PPV_ARGS(&enumerator))) &&
        SUCCEEDED(enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, &devices)) &&
        SUCCEEDED(devices->GetCount(&count))) {
      found = count > 0;
    }
  }
  if (SUCCEEDED(init)) CoUninitialize();
  return found;
}

}
