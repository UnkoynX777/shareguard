#pragma once

#include <cstdint>
#include <functional>
#include <memory>

namespace shareguard {

class AudioSessionWatcher {
 public:
  using SessionHandler = std::function<void(std::uint32_t pid)>;
  using ChangeHandler = std::function<void()>;

  AudioSessionWatcher(SessionHandler onSessionCreated, ChangeHandler onChange);
  ~AudioSessionWatcher();

  AudioSessionWatcher(const AudioSessionWatcher&) = delete;
  AudioSessionWatcher& operator=(const AudioSessionWatcher&) = delete;

  void attach();
  void service();
  bool devicesChanged();

  struct State;
  struct Registrations;

 private:
  std::shared_ptr<State> state_;
  std::unique_ptr<Registrations> registrations_;
};

}
