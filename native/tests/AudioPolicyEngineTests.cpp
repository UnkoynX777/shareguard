#include "TestSnapshots.hpp"
#include "audio/engine/AudioPolicyEngine.hpp"

#include <doctest/doctest.h>

#include <random>

using namespace shareguard;
using namespace shareguard::testing;

namespace {

ProcessSnapshot threeApps() {
  ProcessSnapshot snapshot;
  snapshot.groups = {playingApp("chrome.exe", 100), playingApp("discord.exe", 200), playingApp("spotify.exe", 300)};
  return snapshot;
}

}

TEST_CASE("one blocked tree uses a single exclusion") {
  const AudioPolicyEngine engine{true};
  const CapturePlan plan = engine.plan(threeApps(), blocking({"discord.exe"}));
  CHECK(plan.strategy == CaptureStrategy::SingleProcessExclusion);
  CHECK(plan.excludeRootPid == 200);

  const CapturePlan session =
      engine.sessionPlan(threeApps(), blocking({"discord.exe"}), CaptureStrategy::SystemLoopback);
  CHECK(session.strategy == CaptureStrategy::SingleProcessExclusion);
  CHECK(session.excludeRootPid == 200);
}

TEST_CASE("several blocked trees mix only the allowed applications") {
  const AudioPolicyEngine engine{true};
  const CapturePlan plan =
      engine.sessionPlan(threeApps(), blocking({"discord.exe", "spotify.exe"}), CaptureStrategy::SystemLoopback);
  CHECK(plan.strategy == CaptureStrategy::AllowedProcessMix);
  CHECK(contains(plan.includeRootPids, 100));
  CHECK_FALSE(contains(plan.includeRootPids, 200));
  CHECK_FALSE(contains(plan.includeRootPids, 300));
}

TEST_CASE("a session that entered the mix stays in the mix for one block") {
  const AudioPolicyEngine engine{true};
  const CapturePlan plan =
      engine.sessionPlan(threeApps(), blocking({"discord.exe"}), CaptureStrategy::AllowedProcessMix);
  CHECK(plan.strategy == CaptureStrategy::AllowedProcessMix);
  CHECK(contains(plan.includeRootPids, 100));
  CHECK_FALSE(contains(plan.includeRootPids, 200));
}

TEST_CASE("nothing blocked returns to the system loopback") {
  const AudioPolicyEngine engine{true};
  CHECK(engine.sessionPlan(threeApps(), blocking({}), CaptureStrategy::AllowedProcessMix).strategy ==
        CaptureStrategy::SystemLoopback);
}

TEST_CASE("protection off never filters") {
  const AudioPolicyEngine engine{true};
  AudioPolicy off = blocking({"discord.exe"});
  off.protectionEnabled = false;
  CHECK(engine.sessionPlan(threeApps(), off, CaptureStrategy::AllowedProcessMix).strategy ==
        CaptureStrategy::SystemLoopback);
}

TEST_CASE("one process tree with many children is one exclusion") {
  const AudioPolicyEngine engine{true};
  ApplicationGroup firefox = playingApp("firefox.exe", 10);
  firefox.pids = {10, 11, 12, 13};
  ProcessSnapshot snapshot;
  snapshot.groups = {firefox, playingApp("chrome.exe", 100)};

  const CapturePlan plan = engine.sessionPlan(snapshot, blocking({"firefox.exe"}), CaptureStrategy::SystemLoopback);
  CHECK(plan.strategy == CaptureStrategy::SingleProcessExclusion);
  CHECK(plan.excludeRootPid == 10);
}

TEST_CASE("an application with two roots cannot use a single exclusion") {
  const AudioPolicyEngine engine{true};
  ApplicationGroup firefox = playingApp("firefox.exe", 10);
  firefox.rootPids = {10, 40};
  firefox.pids = {10, 11, 40, 41};
  ProcessSnapshot snapshot;
  snapshot.groups = {firefox, playingApp("chrome.exe", 100)};

  CHECK(engine.plan(snapshot, blocking({"firefox.exe"})).strategy == CaptureStrategy::AllowedProcessMix);
}

TEST_CASE("random policy sequences keep the strategy invariants") {
  const AudioPolicyEngine engine{true};
  const ProcessSnapshot snapshot = threeApps();
  CaptureStrategy floor = CaptureStrategy::SystemLoopback;
  std::mt19937 rng(1);

  for (int iteration = 0; iteration < 1000; ++iteration) {
    AudioPolicy policy;
    policy.protectionEnabled = true;
    if (iteration == 0 || (rng() % 2) == 0) policy.blockedIds.emplace_back("discord.exe");
    if ((rng() % 2) == 0) policy.blockedIds.emplace_back("spotify.exe");

    const CaptureStrategy before = floor;
    const CapturePlan plan = engine.sessionPlan(snapshot, policy, floor);
    if (plan.strategy != CaptureStrategy::SingleProcessExclusion) floor = plan.strategy;

    CAPTURE(iteration);
    if (policy.blockedIds.size() == 1 && before != CaptureStrategy::AllowedProcessMix) {
      CHECK(plan.strategy == CaptureStrategy::SingleProcessExclusion);
    }
    if (policy.blockedIds.size() >= 2) CHECK(plan.strategy == CaptureStrategy::AllowedProcessMix);
    if (plan.strategy == CaptureStrategy::AllowedProcessMix) {
      CHECK(contains(plan.includeRootPids, 100));
      CHECK(contains(plan.includeRootPids, 200) == !policy.blocks("discord.exe"));
      CHECK(contains(plan.includeRootPids, 300) == !policy.blocks("spotify.exe"));
    }
  }
}

TEST_CASE("without per-process capture a running blocked application mutes the share") {
  const AudioPolicyEngine legacy{false};
  CHECK(legacy.plan(threeApps(), blocking({"discord.exe"})).strategy == CaptureStrategy::Muted);
  CHECK(legacy.plan(threeApps(), blocking({"discord.exe", "spotify.exe"})).strategy == CaptureStrategy::Muted);
  CHECK(legacy.sessionPlan(threeApps(), blocking({"discord.exe"}), CaptureStrategy::AllowedProcessMix).strategy ==
        CaptureStrategy::Muted);
  const CapturePlan muted = legacy.plan(threeApps(), blocking({"discord.exe"}));
  CHECK_FALSE(planCaptures(muted, 100, {}));
  CHECK(muted.includeRootPids.empty());
}

TEST_CASE("without per-process capture nothing blocked or protection off still shares everything") {
  const AudioPolicyEngine legacy{false};
  CHECK(legacy.plan(threeApps(), blocking({"teams.exe"})).strategy == CaptureStrategy::SystemLoopback);
  AudioPolicy off = blocking({"discord.exe"});
  off.protectionEnabled = false;
  CHECK(legacy.plan(threeApps(), off).strategy == CaptureStrategy::SystemLoopback);
  CHECK(legacy.sessionPlan(threeApps(), off, CaptureStrategy::SystemLoopback).strategy ==
        CaptureStrategy::SystemLoopback);
}

TEST_CASE("mute all silences the share whatever else the policy says") {
  const AudioPolicyEngine engine{true};
  AudioPolicy policy = blocking({});
  policy.muteAll = true;
  CHECK(engine.plan(threeApps(), policy).strategy == CaptureStrategy::Muted);
  policy.protectionEnabled = false;
  CHECK(engine.sessionPlan(threeApps(), policy, CaptureStrategy::SystemLoopback).strategy == CaptureStrategy::Muted);
  policy.muteAll = false;
  CHECK(engine.sessionPlan(threeApps(), policy, CaptureStrategy::SystemLoopback).strategy ==
        CaptureStrategy::SystemLoopback);
}
