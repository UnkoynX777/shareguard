#include "process/AudioSessionWatcher.hpp"

#include "logging/Logger.hpp"

#include <windows.h>

#include <audiopolicy.h>
#include <mmdeviceapi.h>

#include <wrl/client.h>
#include <atomic>
#include <mutex>
#include <vector>

namespace shareguard {

using Microsoft::WRL::ComPtr;

struct AudioSessionWatcher::State {
  std::mutex mutex;
  SessionHandler onSessionCreated;
  ChangeHandler onChange;
  std::vector<ComPtr<IAudioSessionControl>> pending;
  std::atomic<bool> devicesChanged{true};

  void sessionCreated(IAudioSessionControl* session) {
    DWORD pid = 0;
    ComPtr<IAudioSessionControl2> control2;
    if (session != nullptr && SUCCEEDED(session->QueryInterface(IID_PPV_ARGS(&control2)))) {
      control2->GetProcessId(&pid);
    }
    std::lock_guard<std::mutex> lock(mutex);
    if (session != nullptr) pending.emplace_back(session);
    if (pid != 0 && onSessionCreated) onSessionCreated(pid);
    if (onChange) onChange();
  }

  void changed() {
    std::lock_guard<std::mutex> lock(mutex);
    if (onChange) onChange();
  }
};

namespace {

template <typename Interface>
class Callback : public Interface {
 public:
  explicit Callback(std::shared_ptr<AudioSessionWatcher::State> state) : state_(std::move(state)) {}
  virtual ~Callback() = default;

  ULONG STDMETHODCALLTYPE AddRef() override { return ++refs_; }
  ULONG STDMETHODCALLTYPE Release() override {
    const ULONG refs = --refs_;
    if (refs == 0) delete this;
    return refs;
  }
  HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** object) override {
    if (object == nullptr) return E_POINTER;
    if (riid == __uuidof(IUnknown) || riid == __uuidof(Interface)) {
      *object = static_cast<Interface*>(this);
      AddRef();
      return S_OK;
    }
    *object = nullptr;
    return E_NOINTERFACE;
  }

 protected:
  std::shared_ptr<AudioSessionWatcher::State> state_;

 private:
  std::atomic<ULONG> refs_{1};
};

class SessionCreated final : public Callback<IAudioSessionNotification> {
 public:
  using Callback::Callback;
  HRESULT STDMETHODCALLTYPE OnSessionCreated(IAudioSessionControl* session) override {
    state_->sessionCreated(session);
    return S_OK;
  }
};

class SessionEvents final : public Callback<IAudioSessionEvents> {
 public:
  using Callback::Callback;
  HRESULT STDMETHODCALLTYPE OnDisplayNameChanged(LPCWSTR, LPCGUID) override { return S_OK; }
  HRESULT STDMETHODCALLTYPE OnIconPathChanged(LPCWSTR, LPCGUID) override { return S_OK; }
  HRESULT STDMETHODCALLTYPE OnSimpleVolumeChanged(float, BOOL, LPCGUID) override { return S_OK; }
  HRESULT STDMETHODCALLTYPE OnChannelVolumeChanged(DWORD, float*, DWORD, LPCGUID) override { return S_OK; }
  HRESULT STDMETHODCALLTYPE OnGroupingParamChanged(LPCGUID, LPCGUID) override { return S_OK; }
  HRESULT STDMETHODCALLTYPE OnStateChanged(AudioSessionState) override {
    state_->changed();
    return S_OK;
  }
  HRESULT STDMETHODCALLTYPE OnSessionDisconnected(AudioSessionDisconnectReason) override {
    state_->changed();
    return S_OK;
  }
};

class DeviceEvents final : public Callback<IMMNotificationClient> {
 public:
  using Callback::Callback;
  HRESULT STDMETHODCALLTYPE OnDeviceStateChanged(LPCWSTR, DWORD) override { return notify(); }
  HRESULT STDMETHODCALLTYPE OnDeviceAdded(LPCWSTR) override { return notify(); }
  HRESULT STDMETHODCALLTYPE OnDeviceRemoved(LPCWSTR) override { return notify(); }
  HRESULT STDMETHODCALLTYPE OnDefaultDeviceChanged(EDataFlow, ERole, LPCWSTR) override { return notify(); }
  HRESULT STDMETHODCALLTYPE OnPropertyValueChanged(LPCWSTR, const PROPERTYKEY) override { return S_OK; }

 private:
  HRESULT notify() {
    state_->devicesChanged.store(true);
    state_->changed();
    return S_OK;
  }
};

}

struct AudioSessionWatcher::Registrations {
  ComPtr<IMMDeviceEnumerator> enumerator;
  ComPtr<DeviceEvents> devices;
  std::vector<std::pair<ComPtr<IAudioSessionManager2>, ComPtr<SessionCreated>>> managers;
  std::vector<std::pair<ComPtr<IAudioSessionControl>, ComPtr<SessionEvents>>> sessions;

  void clearSessions() {
    for (auto& [manager, callback] : managers) manager->UnregisterSessionNotification(callback.Get());
    managers.clear();
    for (auto& [session, callback] : sessions) session->UnregisterAudioSessionNotification(callback.Get());
    sessions.clear();
  }

  ~Registrations() {
    clearSessions();
    if (enumerator && devices) enumerator->UnregisterEndpointNotificationCallback(devices.Get());
  }
};

namespace {

void watchSession(AudioSessionWatcher::Registrations& registered,
                  const std::shared_ptr<AudioSessionWatcher::State>& state,
                  const ComPtr<IAudioSessionControl>& session) {
  ComPtr<SessionEvents> events;
  events.Attach(new SessionEvents(state));
  if (SUCCEEDED(session->RegisterAudioSessionNotification(events.Get()))) {
    registered.sessions.emplace_back(session, events);
  }
}

}

AudioSessionWatcher::AudioSessionWatcher(SessionHandler onSessionCreated, ChangeHandler onChange)
    : state_(std::make_shared<State>()) {
  state_->onSessionCreated = std::move(onSessionCreated);
  state_->onChange = std::move(onChange);
}

AudioSessionWatcher::~AudioSessionWatcher() {
  {
    std::lock_guard<std::mutex> lock(state_->mutex);
    state_->onSessionCreated = nullptr;
    state_->onChange = nullptr;
    state_->pending.clear();
  }
  registrations_.reset();
}

bool AudioSessionWatcher::devicesChanged() { return state_->devicesChanged.exchange(false); }

void AudioSessionWatcher::attach() {
  if (!registrations_) {
    registrations_ = std::make_unique<Registrations>();
    if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL,
                                IID_PPV_ARGS(&registrations_->enumerator)))) {
      Logger::error("audio session watcher could not open the device enumerator");
      registrations_.reset();
      return;
    }
    registrations_->devices.Attach(new DeviceEvents(state_));
    if (FAILED(registrations_->enumerator->RegisterEndpointNotificationCallback(registrations_->devices.Get()))) {
      registrations_->devices.Reset();
    }
  }
  registrations_->clearSessions();

  ComPtr<IMMDeviceCollection> devices;
  if (FAILED(registrations_->enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, &devices))) return;
  UINT count = 0;
  devices->GetCount(&count);
  for (UINT index = 0; index < count; ++index) {
    ComPtr<IMMDevice> device;
    ComPtr<IAudioSessionManager2> manager;
    if (FAILED(devices->Item(index, &device)) ||
        FAILED(device->Activate(__uuidof(IAudioSessionManager2), CLSCTX_ALL, nullptr, &manager))) {
      continue;
    }
    ComPtr<SessionCreated> created;
    created.Attach(new SessionCreated(state_));
    if (FAILED(manager->RegisterSessionNotification(created.Get()))) continue;
    registrations_->managers.emplace_back(manager, created);

    ComPtr<IAudioSessionEnumerator> sessions;
    if (FAILED(manager->GetSessionEnumerator(&sessions))) continue;
    int sessionCount = 0;
    sessions->GetCount(&sessionCount);
    for (int item = 0; item < sessionCount; ++item) {
      ComPtr<IAudioSessionControl> session;
      if (SUCCEEDED(sessions->GetSession(item, &session))) watchSession(*registrations_, state_, session);
    }
  }
  Logger::info("audio session watcher attached endpoints=" + std::to_string(registrations_->managers.size()) +
               " sessions=" + std::to_string(registrations_->sessions.size()));
}

void AudioSessionWatcher::service() {
  std::vector<ComPtr<IAudioSessionControl>> pending;
  {
    std::lock_guard<std::mutex> lock(state_->mutex);
    pending.swap(state_->pending);
  }
  if (!registrations_) return;
  for (const auto& session : pending) watchSession(*registrations_, state_, session);
}

}
