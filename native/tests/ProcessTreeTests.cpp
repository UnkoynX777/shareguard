#include "TestSnapshots.hpp"
#include "audio/engine/AudioPolicyEngine.hpp"
#include "process/ProcessTree.hpp"

#include <doctest/doctest.h>

#include <algorithm>
#include <vector>

using namespace shareguard;
using namespace shareguard::testing;

namespace {

const std::vector<RawProcess> kTrayDiscord = {
    {.pid = 100, .parentPid = 1, .executableName = L"chrome.exe"},
    {.pid = 200, .parentPid = 1, .executableName = L"Discord.exe"},
    {.pid = 201, .parentPid = 200, .executableName = L"Discord.exe"},
};

}

TEST_SUITE("process tree") {
  TEST_CASE("a blocked application in the tray is excluded before it makes a sound") {
    ProcessSnapshot snapshot;
    snapshot.groups = groupProcesses(kTrayDiscord, {100}, {100});
    snapshot.parents = {{100, 1}, {200, 1}, {201, 200}};

    const CapturePlan plan = AudioPolicyEngine{true}.plan(snapshot, blocking({"discord.exe"}));
    CHECK(plan.strategy == CaptureStrategy::SingleProcessExclusion);
    CHECK(plan.excludeRootPid == 200);
  }

  TEST_CASE("the visible list hides background applications only when asked") {
    const std::vector<ApplicationGroup> groups = groupProcesses(kTrayDiscord, {100}, {100});
    REQUIRE(groups.size() == 2);

    const std::vector<ApplicationGroup> interactive = visibleGroups(groups, false);
    REQUIRE(interactive.size() == 1);
    CHECK(interactive.front().id == "chrome.exe");
    CHECK(visibleGroups(groups, true).size() == 2);
  }

  TEST_CASE("an allowed application with a quiet audio session is captured before it plays") {
    const std::vector<RawProcess> processes = {
        {.pid = 100, .parentPid = 1, .executableName = L"chrome.exe"},
        {.pid = 200, .parentPid = 1, .executableName = L"Discord.exe"},
        {.pid = 300, .parentPid = 1, .executableName = L"Spotify.exe"},
        {.pid = 400, .parentPid = 1, .executableName = L"Teams.exe"},
        {.pid = 500, .parentPid = 1, .executableName = L"notepad.exe"},
    };
    ProcessSnapshot snapshot;
    snapshot.groups = groupProcesses(processes, {100}, {}, {300});
    snapshot.parents = {{100, 1}, {200, 1}, {300, 1}, {400, 1}, {500, 1}};

    const CapturePlan plan = AudioPolicyEngine{true}.plan(snapshot, blocking({"discord.exe", "teams.exe"}));
    CHECK(plan.strategy == CaptureStrategy::AllowedProcessMix);
    CHECK(plan.includeRootPids == std::vector<std::uint32_t>{100, 300});
  }

  TEST_CASE("groups child processes under their root") {
    const std::vector<ApplicationGroup> groups = groupProcesses(kTrayDiscord, {}, {});
    const auto discord =
        std::find_if(groups.begin(), groups.end(), [](const auto& group) { return group.id == "discord.exe"; });
    REQUIRE(discord != groups.end());
    CHECK(discord->rootPids == std::vector<std::uint32_t>{200});
    CHECK(discord->pids == std::vector<std::uint32_t>{200, 201});
    CHECK_FALSE(discord->interactive);
  }
}
