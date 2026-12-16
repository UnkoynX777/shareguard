#include "platform/windows/WindowsVersion.hpp"

#include <windows.h>

#include <cstdlib>

namespace shareguard {
namespace {

using RtlGetVersionFn = LONG(WINAPI*)(OSVERSIONINFOEXW*);

}

WindowsVersion currentWindowsVersion() {
  WindowsVersion version;
  HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
  if (ntdll == nullptr) {
    return version;
  }
  const auto query = reinterpret_cast<RtlGetVersionFn>(GetProcAddress(ntdll, "RtlGetVersion"));
  if (query == nullptr) {
    return version;
  }
  OSVERSIONINFOEXW info{};
  info.dwOSVersionInfoSize = sizeof(info);
  if (query(&info) != 0) {
    return version;
  }
  version.major = info.dwMajorVersion;
  version.minor = info.dwMinorVersion;
  version.build = info.dwBuildNumber;
  return version;
}

bool simulatingLegacyWindows() {
  char* value = nullptr;
  std::size_t length = 0;
  const bool set =
      _dupenv_s(&value, &length, "SHAREGUARD_SIMULATE_LEGACY_WINDOWS") == 0 && value != nullptr && value[0] == '1';
  std::free(value);
  return set;
}

bool windowsMaySupportProcessLoopback() {
  static const bool supported = !simulatingLegacyWindows() && currentWindowsVersion().build >= 19041;
  return supported;
}

bool windowsDocumentsProcessLoopback() { return currentWindowsVersion().build >= 20348; }

}
