#pragma once

#include <cstdint>
#include <memory>
#include <unordered_map>

namespace shareguard {

class SessionMeters {
 public:
  SessionMeters();
  ~SessionMeters();

  SessionMeters(const SessionMeters&) = delete;
  SessionMeters& operator=(const SessionMeters&) = delete;

  std::unordered_map<std::uint32_t, float> peaks();

 private:
  struct State;
  std::unique_ptr<State> state_;
};

}
