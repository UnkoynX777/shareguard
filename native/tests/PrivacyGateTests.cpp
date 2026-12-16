#include "audio/engine/AudioPolicyEngine.hpp"

#include <doctest/doctest.h>

using namespace shareguard;

namespace {

const std::unordered_map<std::uint32_t, std::uint32_t> kParents = {
    {100, 4}, {101, 100}, {102, 101}, {200, 4}, {201, 200}, {300, 4},
};

}

TEST_SUITE("privacy gate") {
  TEST_CASE("the full mix captures every new process") {
    CHECK(planCaptures({CaptureStrategy::SystemLoopback, 0, {}}, 300, kParents));
  }

  TEST_CASE("an exclusion keeps out the excluded root and every descendant, but not other processes") {
    const CapturePlan plan{CaptureStrategy::SingleProcessExclusion, 100, {}};
    CHECK_FALSE(planCaptures(plan, 100, kParents));
    CHECK_FALSE(planCaptures(plan, 102, kParents));
    CHECK(planCaptures(plan, 200, kParents));
    CHECK(planCaptures(plan, 999, kParents));
  }

  TEST_CASE("a mix captures only included roots and their descendants") {
    const CapturePlan plan{CaptureStrategy::AllowedProcessMix, 0, {200}};
    CHECK(planCaptures(plan, 200, kParents));
    CHECK(planCaptures(plan, 201, kParents));
    CHECK_FALSE(planCaptures(plan, 100, kParents));
    CHECK_FALSE(planCaptures(plan, 999, kParents));
  }
}
