#pragma once

#include "process/ProcessCatalog.hpp"

#include <condition_variable>
#include <cstdint>
#include <functional>
#include <mutex>
#include <thread>

namespace shareguard {

class ProcessMonitor {
 public:
  using Listener = std::function<void(const ProcessSnapshot&)>;
  using SessionListener = std::function<void(std::uint32_t pid)>;

  ProcessMonitor(ProcessCatalog& catalog, Listener listener, SessionListener sessionListener = {});
  ~ProcessMonitor();

  ProcessMonitor(const ProcessMonitor&) = delete;
  ProcessMonitor& operator=(const ProcessMonitor&) = delete;

 private:
  void loop(std::stop_token stop);
  void wake();
  std::string signature(const std::vector<ApplicationGroup>& groups) const;

  ProcessCatalog& catalog_;
  Listener listener_;
  SessionListener sessionListener_;
  std::mutex mutex_;
  std::condition_variable_any wakeup_;
  bool pending_ = false;
  std::jthread thread_;
};

}
