#include "app/Application.hpp"

#include "audio/engine/AudioEngine.hpp"
#include "audio/engine/AudioPolicyEngine.hpp"
#include "audio/format/WavWriter.hpp"
#include "diagnostics/Probe.hpp"
#include "logging/Logger.hpp"
#include "messaging/MessageDispatcher.hpp"
#include "messaging/NativeMessagingHost.hpp"
#include "messaging/Protocol.hpp"
#include "platform/windows/AppIcon.hpp"
#include "platform/windows/ComRuntime.hpp"
#include "platform/windows/SessionMeters.hpp"
#include "platform/windows/WinHandle.hpp"
#include "process/AudioLevels.hpp"
#include "process/ProcessCatalog.hpp"
#include "process/ProcessIdentity.hpp"
#include "process/ProcessMonitor.hpp"
#include "process/ProcessTree.hpp"
#include "session/ShareSession.hpp"
#include "state/RuntimeState.hpp"

#include <windows.h>

#include <audioclient.h>
#include <endpointvolume.h>
#include <mmdeviceapi.h>

#include <wrl/client.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <condition_variable>
#include <cstdlib>
#include <mutex>
#include <string>
#include <thread>
#include <unordered_map>
#include <utility>
#include <vector>

#include <fcntl.h>
#include <io.h>
#include <stdio.h>

namespace shareguard {
namespace {

constexpr unsigned kIconSize = 32;
constexpr std::size_t kIconCacheLimit = 512;
constexpr auto kMeterInterval = std::chrono::milliseconds(125);

struct ToneSettings {
  double frequency = 440.0;
  double amplitude = 0.45;
  bool otherDevice = false;
  int startAfterMs = 0;
};

std::wstring endpointId(IMMDevice* device) {
  LPWSTR id = nullptr;
  if (device == nullptr || FAILED(device->GetId(&id)) || id == nullptr) return {};
  std::wstring value(id);
  CoTaskMemFree(id);
  return value;
}

Microsoft::WRL::ComPtr<IMMDevice> toneDevice(IMMDeviceEnumerator* enumerator, bool otherDevice) {
  Microsoft::WRL::ComPtr<IMMDevice> defaultDevice;
  if (FAILED(enumerator->GetDefaultAudioEndpoint(eRender, eConsole, &defaultDevice))) return nullptr;
  if (!otherDevice) return defaultDevice;
  const std::wstring defaultId = endpointId(defaultDevice.Get());
  Microsoft::WRL::ComPtr<IMMDeviceCollection> devices;
  if (FAILED(enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, &devices))) return nullptr;
  UINT count = 0;
  devices->GetCount(&count);
  for (UINT index = 0; index < count; ++index) {
    Microsoft::WRL::ComPtr<IMMDevice> device;
    if (SUCCEEDED(devices->Item(index, &device)) && endpointId(device.Get()) != defaultId) return device;
  }
  return nullptr;
}

void renderTone(std::stop_token stop, ToneSettings tone) {
  ComRuntime com;
  if (!com.ok()) {
    return;
  }
  Microsoft::WRL::ComPtr<IMMDeviceEnumerator> enumerator;
  if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, IID_PPV_ARGS(&enumerator)))) {
    return;
  }
  const Microsoft::WRL::ComPtr<IMMDevice> device = toneDevice(enumerator.Get(), tone.otherDevice);
  if (!device) {
    Logger::error("tone renderer found no output device");
    return;
  }
  Microsoft::WRL::ComPtr<IAudioClient> client;
  if (FAILED(device->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr, &client))) {
    return;
  }
  WAVEFORMATEX* mix = nullptr;
  if (FAILED(client->GetMixFormat(&mix)) || mix == nullptr) {
    Logger::error("tone renderer failed to read the mix format");
    return;
  }
  const DWORD flags = AUDCLNT_STREAMFLAGS_EVENTCALLBACK;
  if (FAILED(client->Initialize(AUDCLNT_SHAREMODE_SHARED, flags, 0, 0, mix, nullptr))) {
    Logger::error("tone renderer failed to open the output device");
    CoTaskMemFree(mix);
    return;
  }
  const bool floatFormat = mix->wFormatTag == WAVE_FORMAT_IEEE_FLOAT ||
                           (mix->wFormatTag == WAVE_FORMAT_EXTENSIBLE && mix->wBitsPerSample == 32);
  const int channels = mix->nChannels > 0 ? mix->nChannels : 2;
  const int rate = mix->nSamplesPerSec > 0 ? static_cast<int>(mix->nSamplesPerSec) : 48000;
  Logger::info("tone format channels=" + std::to_string(channels) + " rate=" + std::to_string(rate) +
               " bits=" + std::to_string(mix->wBitsPerSample) + " tag=" + std::to_string(mix->wFormatTag));
  CoTaskMemFree(mix);
  Microsoft::WRL::ComPtr<IAudioRenderClient> render;
  if (FAILED(client->GetService(IID_PPV_ARGS(&render)))) {
    return;
  }
  UINT32 bufferFrames = 0;
  client->GetBufferSize(&bufferFrames);
  ScopedHandle event(CreateEventW(nullptr, FALSE, FALSE, nullptr));
  if (!event || FAILED(client->SetEventHandle(event.get()))) {
    return;
  }
  for (int waited = 0; waited < tone.startAfterMs && !stop.stop_requested(); waited += 10) {
    std::this_thread::sleep_for(std::chrono::milliseconds(10));
  }
  if (stop.stop_requested() || FAILED(client->Start())) {
    return;
  }
  Logger::info("tone renderer " + std::to_string(static_cast<int>(tone.frequency)) +
               "Hz buffer=" + std::to_string(bufferFrames));
  Microsoft::WRL::ComPtr<IAudioMeterInformation> meter;
  client->GetService(IID_PPV_ARGS(&meter));
  double phase = 0.0;
  const double step = 2.0 * 3.141592653589793 * tone.frequency / static_cast<double>(rate);
  std::uint64_t rendered = 0;
  bool loggedMeter = false;
  while (!stop.stop_requested()) {
    UINT32 padding = 0;
    if (FAILED(client->GetCurrentPadding(&padding)) || padding > bufferFrames) {
      break;
    }
    const UINT32 available = bufferFrames - padding;
    if (available == 0) {
      WaitForSingleObject(event.get(), 20);
      continue;
    }
    BYTE* data = nullptr;
    if (FAILED(render->GetBuffer(available, &data)) || data == nullptr) {
      break;
    }
    for (UINT32 frame = 0; frame < available; ++frame) {
      const float value = static_cast<float>(std::sin(phase) * tone.amplitude);
      if (floatFormat) {
        auto* samples = reinterpret_cast<float*>(data);
        for (int channel = 0; channel < channels; ++channel) {
          samples[static_cast<size_t>(frame) * static_cast<size_t>(channels) + static_cast<size_t>(channel)] = value;
        }
      } else {
        auto* samples = reinterpret_cast<std::int16_t*>(data);
        const auto sample = static_cast<std::int16_t>(value * 32767.0f);
        for (int channel = 0; channel < channels; ++channel) {
          samples[static_cast<size_t>(frame) * static_cast<size_t>(channels) + static_cast<size_t>(channel)] = sample;
        }
      }
      phase += step;
      if (phase > 6.283185307179586) {
        phase -= 6.283185307179586;
      }
    }
    render->ReleaseBuffer(available, 0);
    rendered += available;
    if (!loggedMeter && rendered > 48000 && meter) {
      float peak = 0.0f;
      meter->GetPeakValue(&peak);
      Logger::info("tone meter=" + std::to_string(peak));
      loggedMeter = true;
    }
  }
  Logger::info("tone rendered=" + std::to_string(rendered));
  client->Stop();
}

int captureWav(const std::wstring& path, int seconds, const std::vector<std::string>& blocked, bool tone,
               bool muteAll) {
  ComRuntime com;
  ProcessCatalog catalog;
  AudioPolicy policy;
  policy.protectionEnabled = true;
  policy.blockedIds = blocked;
  policy.muteAll = muteAll;
  WavWriter writer;
  std::string error;
  if (!writer.open(path, error)) {
    Logger::error(error);
    return 1;
  }
  PROCESS_INFORMATION toneProcess{};
  if (tone) {
    wchar_t self[MAX_PATH] = {};
    GetModuleFileNameW(nullptr, self, MAX_PATH);
    std::wstring command = L"\"";
    command += self;
    command += L"\" --debug --tone-only --seconds ";
    command += std::to_wstring(seconds + 2);
    std::vector<wchar_t> buffer(command.begin(), command.end());
    buffer.push_back(L'\0');
    STARTUPINFOW startup{};
    startup.cb = sizeof(startup);
    if (!CreateProcessW(nullptr, buffer.data(), nullptr, nullptr, FALSE, 0, nullptr, nullptr, &startup, &toneProcess)) {
      Logger::error("tone process failed to start");
    } else {
      std::this_thread::sleep_for(std::chrono::milliseconds(400));
    }
  }
  AudioEngine engine;
  std::mutex snapshotMutex;
  ProcessSnapshot latest = catalog.snapshot();
  auto currentSnapshot = [&] {
    std::lock_guard<std::mutex> lock(snapshotMutex);
    return latest;
  };
  std::atomic<bool> failed{false};
  const bool started = engine.start(
      policy, currentSnapshot,
      [&](const AudioFrame& frame) {
        std::string writeError;
        writer.write(frame.pcm.data(), frame.pcm.size(), writeError);
      },
      [&](const std::string& code, const std::string& message) {
        Logger::error(code + " " + message);
        failed.store(true);
      },
      error);
  if (!started) {
    Logger::error(error);
    writer.close(error);
    return 1;
  }
  Logger::info(std::string("strategy changed: ") + captureStrategyName(engine.strategy()));
  {
    ProcessMonitor monitor(
        catalog,
        [&](const ProcessSnapshot& snapshot) {
          {
            std::lock_guard<std::mutex> lock(snapshotMutex);
            latest = snapshot;
          }
          engine.noteSnapshot();
        },
        [&](std::uint32_t pid) { engine.noteAudioSession(pid); });
    std::this_thread::sleep_for(std::chrono::seconds(seconds));
  }
  engine.stop();
  if (toneProcess.hProcess != nullptr) {
    WaitForSingleObject(toneProcess.hProcess, 4000);
    CloseHandle(toneProcess.hThread);
    CloseHandle(toneProcess.hProcess);
  }
  writer.close(error);
  return failed.load() ? 1 : 0;
}

int serve() {
  ComRuntime com;
  ProcessCatalog catalog;
  AudioEngine engine;
  AudioPolicyEngine policyEngine;
  ShareSession session;
  AudioPolicy policy;
  RuntimeState runtime;
  std::mutex runtimeMutex;
  std::mutex snapshotMutex;
  ProcessSnapshot latest;
  std::vector<ApplicationGroup> published;
  bool accepted = false;
  std::atomic<bool> includeBackground{false};
  NativeMessagingHost host;
  engine.setAppliedHandler([&](std::uint64_t revision, CaptureStrategy strategy, int blockedCount) {
    {
      std::lock_guard<std::mutex> lock(runtimeMutex);
      runtime.captureStrategy = strategy;
    }
    host.send(policyAppliedJson(captureStrategyName(strategy), blockedCount, revision, true));
  });
  engine.setStatsHandler([&](const EngineStats& stats) { host.send(statsJson(stats)); });

  auto currentSnapshot = [&] {
    std::lock_guard<std::mutex> lock(snapshotMutex);
    if (latest.groups.empty()) {
      latest = catalog.snapshot();
    }
    return latest;
  };

  ProcessMonitor monitor(
      catalog,
      [&](const ProcessSnapshot& snapshot) {
        std::string diff;
        {
          std::lock_guard<std::mutex> lock(snapshotMutex);
          latest = snapshot;
          if (!accepted) {
            return;
          }
          std::vector<ApplicationGroup> visible = visibleGroups(snapshot.groups, includeBackground.load());
          diff = processDiffJson(published, visible);
          published = std::move(visible);
        }
        engine.noteSnapshot();
        if (!diff.empty()) {
          host.send(diff);
        }
      },
      [&](std::uint32_t pid) { engine.noteAudioSession(pid); });

  MessageDispatcher dispatcher;
  MessageDispatcher::Actions actions;
  actions.snapshot = [&](bool include) {
    includeBackground.store(include);
    std::lock_guard<std::mutex> lock(snapshotMutex);
    latest = catalog.snapshot();
    published = visibleGroups(latest.groups, include);
    accepted = true;
    return ProcessSnapshot{published, latest.parents};
  };
  actions.setIncludeBackground = [&](bool include) { includeBackground.store(include); };
  actions.applyPolicy = [&](const AudioPolicy& incoming) {
    policy = incoming;
    {
      std::lock_guard<std::mutex> lock(runtimeMutex);
      runtime.protectionEnabled = incoming.protectionEnabled;
      runtime.blockedCount = static_cast<int>(incoming.blockedIds.size());
    }
    return engine.applyPolicy(incoming);
  };
  actions.capturing = [&] { return engine.capturing(); };
  actions.startCapture = [&](std::string& code, std::string& error) {
    const bool started = engine.start(
        policy, currentSnapshot, [&](const AudioFrame& frame) { host.send(audioFrameJson(frame)); },
        [&](const std::string& failureCode, const std::string& message) {
          {
            std::lock_guard<std::mutex> lock(runtimeMutex);
            runtime.lastError = message;
          }
          host.send(errorJson(failureCode, message));
        },
        error);
    if (!started) {
      code = engine.failureCode();
      if (code.empty()) code = "AUDIO_INITIALIZATION_FAILED";
      {
        std::lock_guard<std::mutex> lock(runtimeMutex);
        runtime.lastError = error;
      }
      session.setActive(false);
      return false;
    }
    session.setActive(true);
    std::lock_guard<std::mutex> lock(runtimeMutex);
    runtime.lastError.clear();
    runtime.captureStrategy = engine.strategy();
    return true;
  };
  actions.stopCapture = [&] {
    session.setActive(false);
    engine.stop();
  };
  actions.strategyName = [&] {
    if (engine.capturing()) return captureStrategyName(engine.strategy());
    return captureStrategyName(
        policyEngine.sessionPlan(currentSnapshot(), policy, CaptureStrategy::SystemLoopback).strategy);
  };
  actions.blockedCount = [&] { return static_cast<int>(policy.blockedIds.size()); };
  actions.status = [&] {
    const CaptureStrategy strategy =
        engine.capturing()
            ? engine.strategy()
            : policyEngine.sessionPlan(currentSnapshot(), policy, CaptureStrategy::SystemLoopback).strategy;
    std::lock_guard<std::mutex> lock(runtimeMutex);
    runtime.capturing = engine.capturing();
    runtime.sharing = session.active();
    runtime.captureStrategy = strategy;
    runtime.activeSourceCount = engine.sourceCount();
    runtime.blockedCount = static_cast<int>(policy.blockedIds.size());
    return statusJson(runtime.capturing, runtime.sharing, runtime.protectionEnabled,
                      captureStrategyName(runtime.captureStrategy), runtime.blockedCount, runtime.activeSourceCount,
                      runtime.lastError);
  };

  std::mutex iconMutex;
  std::unordered_map<std::string, std::vector<std::uint8_t>> iconCache;
  actions.appIcons = [&](const std::vector<std::string>& ids) {
    std::unordered_map<std::string, std::wstring> paths;
    {
      std::lock_guard<std::mutex> lock(snapshotMutex);
      for (const ApplicationGroup& group : latest.groups) paths.emplace(group.id, group.executablePath);
    }
    std::vector<std::pair<std::string, std::vector<std::uint8_t>>> icons;
    std::lock_guard<std::mutex> lock(iconMutex);
    for (const std::string& requested : ids) {
      const std::string id = normalizeIdentity(requested);
      auto cached = iconCache.find(id);
      if (cached == iconCache.end()) {
        const auto path = paths.find(id);
        if (path == paths.end()) {
          icons.emplace_back(requested, std::vector<std::uint8_t>{});
          continue;
        }
        if (iconCache.size() >= kIconCacheLimit) iconCache.clear();
        cached = iconCache.emplace(id, executableIconPng(path->second, kIconSize)).first;
      }
      icons.emplace_back(requested, cached->second);
    }
    return appIconsJson(icons);
  };

  std::mutex meterMutex;
  std::jthread meterThread;
  actions.setLevelMeters = [&](bool enabled) {
    std::lock_guard<std::mutex> lock(meterMutex);
    if (!enabled) {
      meterThread = std::jthread{};
      return;
    }
    if (meterThread.joinable()) return;
    meterThread = std::jthread([&](std::stop_token stop) {
      ComRuntime meterCom;
      SessionMeters meters;
      std::vector<AppLevel> last;
      std::mutex waitMutex;
      std::condition_variable_any wait;
      while (!stop.stop_requested()) {
        std::vector<ApplicationGroup> groups;
        {
          std::lock_guard<std::mutex> snapshotLock(snapshotMutex);
          groups = latest.groups;
        }
        std::vector<AppLevel> levels = groupLevels(groups, meters.peaks());
        if (levels != last) {
          host.send(audioLevelsJson(levels));
          last = std::move(levels);
        }
        std::unique_lock<std::mutex> waitLock(waitMutex);
        wait.wait_for(waitLock, stop, kMeterInterval, [] { return false; });
      }
    });
  };

  host.run([&](const std::string& json) {
    dispatcher.handle(json, [&](const std::string& message) { host.send(message); }, actions);
  });
  {
    std::lock_guard<std::mutex> lock(meterMutex);
    meterThread = std::jthread{};
  }
  engine.stop();
  return 0;
}

}

int Application::run(int argc, wchar_t** argv) {
  _setmode(_fileno(stdin), _O_BINARY);
  _setmode(_fileno(stdout), _O_BINARY);
  SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX);

  bool debug = GetEnvironmentVariableW(L"SHAREGUARD_DEBUG", nullptr, 0) > 0;
  bool capture = false;
  bool tone = false;
  bool muteAll = false;
  bool toneOnly = false;
  bool probe = false;
  ToneSettings toneSettings;
  std::wstring wavPath;
  int seconds = 5;
  std::vector<std::string> blocked;
  for (int index = 1; index < argc; ++index) {
    const std::wstring arg = argv[index];
    if (arg == L"--debug") {
      debug = true;
    } else if (arg == L"--tone") {
      tone = true;
    } else if (arg == L"--tone-only") {
      toneOnly = true;
    } else if (arg == L"--probe") {
      probe = true;
    } else if (arg == L"--frequency" && index + 1 < argc) {
      toneSettings.frequency = std::clamp(_wtof(argv[++index]), 20.0, 20000.0);
    } else if (arg == L"--amplitude" && index + 1 < argc) {
      toneSettings.amplitude = std::clamp(_wtof(argv[++index]), 0.0, 1.0);
    } else if (arg == L"--other-device") {
      toneSettings.otherDevice = true;
    } else if (arg == L"--start-after" && index + 1 < argc) {
      toneSettings.startAfterMs = std::clamp(_wtoi(argv[++index]), 0, 30000);
    } else if (arg == L"--capture-wav" && index + 1 < argc) {
      capture = true;
      wavPath = argv[++index];
    } else if (arg == L"--seconds" && index + 1 < argc) {
      seconds = _wtoi(argv[++index]);
    } else if (arg == L"--mute-all") {
      muteAll = true;
    } else if (arg == L"--block" && index + 1 < argc) {
      blocked.push_back(processIdentity(argv[++index]));
    }
  }
  if (seconds < 1) {
    seconds = 1;
  }
  if (seconds > 30) {
    seconds = 30;
  }
  Logger::setDebug(debug || capture || toneOnly);
  if (probe) {
    const std::string json = probeJson() + "\n";
    DWORD written = 0;
    WriteFile(GetStdHandle(STD_OUTPUT_HANDLE), json.data(), static_cast<DWORD>(json.size()), &written, nullptr);
    return 0;
  }
  if (toneOnly) {
    std::jthread toneThread([toneSettings](std::stop_token stop) { renderTone(stop, toneSettings); });
    std::this_thread::sleep_for(std::chrono::seconds(seconds));
    return 0;
  }
  if (capture) {
    return captureWav(wavPath, seconds, blocked, tone, muteAll);
  }
  return serve();
}

}
