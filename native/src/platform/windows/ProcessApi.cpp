#include "platform/windows/ProcessApi.hpp"

#include "logging/Logger.hpp"
#include "platform/windows/WinHandle.hpp"

#include <audiopolicy.h>
#include <mmdeviceapi.h>
#include <tlhelp32.h>

#include <wrl/client.h>

namespace shareguard {

std::vector<RawProcess> enumerateProcesses() {
  std::vector<RawProcess> processes;
  ScopedHandle snapshot(CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0));
  if (!snapshot) {
    Logger::error("CreateToolhelp32Snapshot failed.");
    return processes;
  }

  PROCESSENTRY32W entry{};
  entry.dwSize = sizeof(entry);
  if (!Process32FirstW(snapshot.get(), &entry)) {
    Logger::error("Process32FirstW failed.");
    return processes;
  }

  do {
    RawProcess process;
    process.pid = entry.th32ProcessID;
    process.parentPid = entry.th32ParentProcessID;
    process.executableName = entry.szExeFile;
    ScopedHandle handle(OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, process.pid));
    if (handle) {
      wchar_t path[32768] = {};
      DWORD size = 32768;
      if (QueryFullProcessImageNameW(handle.get(), 0, path, &size)) {
        process.executablePath = path;
      }
    }
    processes.push_back(std::move(process));
  } while (Process32NextW(snapshot.get(), &entry));
  return processes;
}

std::unordered_set<std::uint32_t> visibleWindowProcessIds() {
  std::unordered_set<std::uint32_t> pids;
  EnumWindows(
      [](HWND window, LPARAM parameter) -> BOOL {
        auto* output = reinterpret_cast<std::unordered_set<std::uint32_t>*>(parameter);
        if (!IsWindowVisible(window) || GetWindow(window, GW_OWNER) != nullptr) {
          return TRUE;
        }
        wchar_t title[8] = {};
        if (GetWindowTextW(window, title, 8) == 0) {
          return TRUE;
        }
        DWORD pid = 0;
        GetWindowThreadProcessId(window, &pid);
        if (pid != 0) {
          output->insert(pid);
        }
        return TRUE;
      },
      reinterpret_cast<LPARAM>(&pids));
  return pids;
}

namespace {

void collectSessions(IMMDevice* device, AudioSessionProcesses& pids) {
  Microsoft::WRL::ComPtr<IAudioSessionManager2> manager;
  if (FAILED(device->Activate(__uuidof(IAudioSessionManager2), CLSCTX_ALL, nullptr, &manager))) return;
  Microsoft::WRL::ComPtr<IAudioSessionEnumerator> sessions;
  if (FAILED(manager->GetSessionEnumerator(&sessions))) return;
  int count = 0;
  sessions->GetCount(&count);
  for (int index = 0; index < count; ++index) {
    Microsoft::WRL::ComPtr<IAudioSessionControl> control;
    Microsoft::WRL::ComPtr<IAudioSessionControl2> control2;
    if (FAILED(sessions->GetSession(index, &control)) || FAILED(control.As(&control2))) continue;
    AudioSessionState state = AudioSessionStateInactive;
    control2->GetState(&state);
    DWORD pid = 0;
    if (FAILED(control2->GetProcessId(&pid)) || pid == 0 || control2->IsSystemSoundsSession() == S_OK) continue;
    pids.any.insert(pid);
    if (state == AudioSessionStateActive) pids.active.insert(pid);
  }
}

}

AudioSessionProcesses audioSessionProcesses() {
  AudioSessionProcesses pids;
  Microsoft::WRL::ComPtr<IMMDeviceEnumerator> enumerator;
  if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, IID_PPV_ARGS(&enumerator)))) {
    return pids;
  }
  Microsoft::WRL::ComPtr<IMMDeviceCollection> devices;
  if (FAILED(enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, &devices))) return pids;
  UINT count = 0;
  devices->GetCount(&count);
  for (UINT index = 0; index < count; ++index) {
    Microsoft::WRL::ComPtr<IMMDevice> device;
    if (SUCCEEDED(devices->Item(index, &device))) collectSessions(device.Get(), pids);
  }
  return pids;
}

std::wstring processExecutableName(std::uint32_t pid) {
  ScopedHandle process(OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid));
  if (!process) return {};
  wchar_t path[MAX_PATH * 2] = {};
  DWORD size = static_cast<DWORD>(std::size(path));
  if (!QueryFullProcessImageNameW(process.get(), 0, path, &size)) return {};
  const std::wstring full(path, size);
  const size_t slash = full.find_last_of(L"\\/");
  return slash == std::wstring::npos ? full : full.substr(slash + 1);
}

bool processRunning(std::uint32_t pid) {
  ScopedHandle process(OpenProcess(SYNCHRONIZE, FALSE, pid));
  return process && WaitForSingleObject(process.get(), 0) == WAIT_TIMEOUT;
}

}
