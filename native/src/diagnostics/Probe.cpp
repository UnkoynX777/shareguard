#include "diagnostics/Probe.hpp"

#include "audio/capture/CaptureSource.hpp"
#include "platform/windows/ComRuntime.hpp"
#include "platform/windows/ProcessApi.hpp"
#include "platform/windows/SystemInfo.hpp"
#include "platform/windows/WinHandle.hpp"
#include "platform/windows/WindowsVersion.hpp"

#include <windows.h>

#include <audioclient.h>
#include <audiopolicy.h>
#include <mmdeviceapi.h>
#include <mmreg.h>
#include <wrl/client.h>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <thread>
#include <unordered_map>
#include <vector>

namespace shareguard {
namespace {

using Microsoft::WRL::ComPtr;

constexpr PROPERTYKEY kDeviceFriendlyName = {
    {0xa45c254e, 0xdf1c, 0x4efd, {0x80, 0x20, 0x67, 0xd1, 0x46, 0xa8, 0x50, 0xe0}}, 14};
constexpr auto kCaptureProbeDuration = std::chrono::milliseconds(600);

std::string jsonString(const std::string& value) { return "\"" + jsonEscape(value) + "\""; }

std::string boolean(bool value) { return value ? "true" : "false"; }

const char* machineName(USHORT machine) {
  switch (machine) {
    case IMAGE_FILE_MACHINE_AMD64:
      return "x64";
    case IMAGE_FILE_MACHINE_ARM64:
      return "arm64";
    case IMAGE_FILE_MACHINE_I386:
      return "x86";
    default:
      return "unknown";
  }
}

const char* processArchitecture() {
#if defined(_M_ARM64)
  return "arm64";
#elif defined(_M_X64)
  return "x64";
#else
  return "x86";
#endif
}

std::string windowsJson() {
  const WindowsVersion version = currentWindowsVersion();
  USHORT processMachine = 0;
  USHORT nativeMachine = 0;
  IsWow64Process2(GetCurrentProcess(), &processMachine, &nativeMachine);
  return "{\"major\":" + std::to_string(version.major) + ",\"minor\":" + std::to_string(version.minor) +
         ",\"build\":" + std::to_string(version.build) +
         ",\"osArchitecture\":" + jsonString(machineName(nativeMachine)) +
         ",\"processArchitecture\":" + jsonString(processArchitecture()) +
         ",\"processLoopbackDocumented\":" + boolean(windowsDocumentsProcessLoopback()) +
         ",\"processLoopbackAvailable\":" + boolean(windowsMaySupportProcessLoopback()) +
         ",\"remoteSession\":" + boolean(remoteSession()) + ",\"outputDevice\":" + boolean(hasActiveRenderEndpoint()) +
         "}";
}

std::string formatJson(const WAVEFORMATEX* format) {
  if (format == nullptr) return "null";
  std::string json = "{\"tag\":" + std::to_string(format->wFormatTag) +
                     ",\"channels\":" + std::to_string(format->nChannels) +
                     ",\"sampleRate\":" + std::to_string(format->nSamplesPerSec) +
                     ",\"bitsPerSample\":" + std::to_string(format->wBitsPerSample);
  if (format->wFormatTag == WAVE_FORMAT_EXTENSIBLE && format->cbSize >= 22) {
    const auto* extensible = reinterpret_cast<const WAVEFORMATEXTENSIBLE*>(format);
    json += ",\"channelMask\":" + std::to_string(extensible->dwChannelMask) +
            ",\"validBits\":" + std::to_string(extensible->Samples.wValidBitsPerSample) +
            ",\"float\":" + boolean(extensible->SubFormat.Data1 == WAVE_FORMAT_IEEE_FLOAT);
  }
  return json + "}";
}

std::string deviceName(IMMDevice* device) {
  ComPtr<IPropertyStore> properties;
  if (FAILED(device->OpenPropertyStore(STGM_READ, &properties))) return {};
  PROPVARIANT value;
  PropVariantInit(&value);
  std::string name;
  if (SUCCEEDED(properties->GetValue(kDeviceFriendlyName, &value)) && value.vt == VT_LPWSTR) {
    name = wideToUtf8(value.pwszVal);
  }
  PropVariantClear(&value);
  return name;
}

std::string deviceId(IMMDevice* device) {
  LPWSTR id = nullptr;
  if (FAILED(device->GetId(&id)) || id == nullptr) return {};
  std::string text = wideToUtf8(id);
  CoTaskMemFree(id);
  return text;
}

std::string mixFormatJson(IMMDevice* device) {
  ComPtr<IAudioClient> client;
  if (FAILED(device->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr, &client))) return "null";
  WAVEFORMATEX* format = nullptr;
  if (FAILED(client->GetMixFormat(&format))) return "null";
  std::string json = formatJson(format);
  CoTaskMemFree(format);
  return json;
}

const char* sessionStateName(AudioSessionState state) {
  switch (state) {
    case AudioSessionStateActive:
      return "active";
    case AudioSessionStateInactive:
      return "inactive";
    default:
      return "expired";
  }
}

std::string sessionsJson(IMMDevice* device, const std::unordered_map<std::uint32_t, std::string>& executables) {
  ComPtr<IAudioSessionManager2> manager;
  ComPtr<IAudioSessionEnumerator> sessions;
  if (FAILED(device->Activate(__uuidof(IAudioSessionManager2), CLSCTX_ALL, nullptr, &manager)) ||
      FAILED(manager->GetSessionEnumerator(&sessions))) {
    return "[]";
  }
  int count = 0;
  sessions->GetCount(&count);
  std::string json = "[";
  bool first = true;
  for (int index = 0; index < count; ++index) {
    ComPtr<IAudioSessionControl> control;
    ComPtr<IAudioSessionControl2> control2;
    if (FAILED(sessions->GetSession(index, &control)) || FAILED(control.As(&control2))) continue;
    DWORD pid = 0;
    control2->GetProcessId(&pid);
    AudioSessionState state = AudioSessionStateExpired;
    control2->GetState(&state);
    const auto executable = executables.find(pid);
    if (!first) json += ",";
    first = false;
    json += "{\"pid\":" + std::to_string(pid) +
            ",\"executable\":" + jsonString(executable == executables.end() ? std::string{} : executable->second) +
            ",\"state\":" + jsonString(sessionStateName(state)) +
            ",\"systemSounds\":" + boolean(control2->IsSystemSoundsSession() == S_OK) + "}";
  }
  return json + "]";
}

std::string endpointsJson() {
  ComPtr<IMMDeviceEnumerator> enumerator;
  if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, IID_PPV_ARGS(&enumerator)))) {
    return "[]";
  }
  std::string defaultId;
  ComPtr<IMMDevice> defaultDevice;
  if (SUCCEEDED(enumerator->GetDefaultAudioEndpoint(eRender, eConsole, &defaultDevice))) {
    defaultId = deviceId(defaultDevice.Get());
  }
  ComPtr<IMMDeviceCollection> devices;
  if (FAILED(enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, &devices))) return "[]";

  std::unordered_map<std::uint32_t, std::string> executables;
  for (const RawProcess& process : enumerateProcesses()) {
    executables.emplace(process.pid, wideToUtf8(process.executableName));
  }

  UINT count = 0;
  devices->GetCount(&count);
  std::string json = "[";
  for (UINT index = 0; index < count; ++index) {
    ComPtr<IMMDevice> device;
    if (FAILED(devices->Item(index, &device))) continue;
    const std::string id = deviceId(device.Get());
    if (index > 0) json += ",";
    json += "{\"name\":" + jsonString(deviceName(device.Get())) + ",\"default\":" + boolean(id == defaultId) +
            ",\"mixFormat\":" + mixFormatJson(device.Get()) +
            ",\"sessions\":" + sessionsJson(device.Get(), executables) + "}";
  }
  return json + "]";
}

std::string captureJson(bool process, bool excludeTree) {
  CaptureSource source;
  std::string error;
  const auto self = static_cast<std::uint32_t>(GetCurrentProcessId());
  const bool opened = process ? source.startProcess(self, excludeTree, error) : source.startSystem(error);
  if (!opened) return "{\"ok\":false,\"error\":" + jsonString(error) + "}";

  std::this_thread::sleep_for(kCaptureProbeDuration);
  std::vector<float> samples(source.buffer().available() * 2);
  const size_t frames = source.buffer().pull(samples.data(), samples.size() / 2);
  float peak = 0.0f;
  for (size_t index = 0; index < frames * 2; ++index) peak = std::max(peak, std::fabs(samples[index]));
  const std::uint64_t captured = source.capturedFrames();
  const int rate = source.sampleRate();
  source.stop();

  const double seconds = std::chrono::duration<double>(kCaptureProbeDuration).count();
  return "{\"ok\":true,\"deviceSampleRate\":" + std::to_string(rate) +
         ",\"framesPerSecond\":" + std::to_string(static_cast<int>(static_cast<double>(captured) / seconds)) +
         ",\"peak\":" + std::to_string(peak) + "}";
}

}

std::string probeJson() {
  ComRuntime com;
  if (!com.ok()) return "{\"error\":\"COM initialization failed.\"}";
  return "{\"windows\":" + windowsJson() + ",\"renderEndpoints\":" + endpointsJson() +
         ",\"capture\":{\"systemLoopback\":" + captureJson(false, false) +
         ",\"processExcludeSelf\":" + captureJson(true, true) + ",\"processIncludeSelf\":" + captureJson(true, false) +
         "}}";
}

}
