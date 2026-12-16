#include "process/ProcessMonitor.hpp"

#include "platform/windows/ComRuntime.hpp"
#include "process/AudioSessionWatcher.hpp"

#include <chrono>
#include <sstream>

namespace shareguard {

constexpr std::chrono::seconds kSafetyScanInterval{5};

ProcessMonitor::ProcessMonitor(ProcessCatalog& catalog, Listener listener, SessionListener sessionListener)
    : catalog_(catalog),
      listener_(std::move(listener)),
      sessionListener_(std::move(sessionListener)),
      thread_([this](std::stop_token stop) { loop(stop); }) {}

void ProcessMonitor::wake() {
  {
    std::lock_guard<std::mutex> lock(mutex_);
    pending_ = true;
  }
  wakeup_.notify_all();
}

ProcessMonitor::~ProcessMonitor() {
  if (thread_.joinable()) {
    thread_.request_stop();
  }
}

void ProcessMonitor::loop(std::stop_token stop) {
  ComRuntime com;
  AudioSessionWatcher watcher(
      [this](std::uint32_t pid) {
        if (sessionListener_) sessionListener_(pid);
      },
      [this] { wake(); });
  std::string previous;
  while (!stop.stop_requested()) {
    if (watcher.devicesChanged()) watcher.attach();
    watcher.service();
    const ProcessSnapshot snapshot = catalog_.snapshot();
    const std::string next = signature(snapshot.groups);
    if (next != previous) {
      previous = next;
      if (listener_) {
        listener_(snapshot);
      }
    }
    std::unique_lock<std::mutex> lock(mutex_);
    wakeup_.wait_for(lock, stop, kSafetyScanInterval, [this] { return pending_; });
    pending_ = false;
  }
}

std::string ProcessMonitor::signature(const std::vector<ApplicationGroup>& groups) const {
  std::ostringstream stream;
  for (const ApplicationGroup& group : groups) {
    stream << group.id << '|' << group.displayName << '|' << (group.audioActive ? '1' : '0')
           << (group.hasAudioSession ? '1' : '0') << '|';
    for (const std::uint32_t root : group.rootPids) {
      stream << root << ',';
    }
    stream << ';';
  }
  return stream.str();
}

}
