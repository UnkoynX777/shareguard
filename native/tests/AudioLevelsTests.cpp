#include "process/AudioLevels.hpp"
#include "process/ProcessTree.hpp"

#include <doctest/doctest.h>

#include <vector>

using namespace shareguard;

TEST_SUITE("audio levels") {
  TEST_CASE("maps a peak to a level that follows loudness") {
    CHECK(levelFromPeak(0.0f) == 0);
    CHECK(levelFromPeak(-1.0f) == 0);
    CHECK(levelFromPeak(0.0005f) == 0);
    CHECK(levelFromPeak(0.001f) == 0);
    CHECK(levelFromPeak(0.01f) == 33);
    CHECK(levelFromPeak(0.1f) == 67);
    CHECK(levelFromPeak(1.0f) == 100);
    CHECK(levelFromPeak(2.0f) == 100);
  }

  TEST_CASE("an application shows the loudest of its processes and silent ones are left out") {
    const std::vector<RawProcess> processes = {
        {.pid = 10, .parentPid = 1, .executableName = L"Spotify.exe", .executablePath = L"C:\\Spotify\\Spotify.exe"},
        {.pid = 11, .parentPid = 10, .executableName = L"Spotify.exe"},
        {.pid = 20, .parentPid = 1, .executableName = L"Discord.exe"},
        {.pid = 30, .parentPid = 1, .executableName = L"Code.exe"},
    };
    const std::vector<ApplicationGroup> groups = groupProcesses(processes, {11, 20}, {});
    const std::vector<AppLevel> levels = groupLevels(groups, {{10, 0.01f}, {11, 0.1f}, {20, 1.0f}, {30, 0.0f}});
    REQUIRE(levels.size() == 2);
    CHECK(levels[0] == AppLevel{"discord.exe", 100});
    CHECK(levels[1] == AppLevel{"spotify.exe", 67});
  }

  TEST_CASE("an application keeps the path of its executable for its icon") {
    const std::vector<RawProcess> processes = {
        {.pid = 11, .parentPid = 10, .executableName = L"Spotify.exe", .executablePath = L"C:\\Child\\Spotify.exe"},
        {.pid = 10, .parentPid = 1, .executableName = L"Spotify.exe", .executablePath = L"C:\\Spotify\\Spotify.exe"},
    };
    const std::vector<ApplicationGroup> groups = groupProcesses(processes, {}, {});
    REQUIRE(groups.size() == 1);
    CHECK(groups[0].executablePath == L"C:\\Spotify\\Spotify.exe");
  }
}
