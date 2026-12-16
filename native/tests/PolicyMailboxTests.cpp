#include "audio/engine/PolicyMailbox.hpp"

#include <doctest/doctest.h>

#include <random>

using namespace shareguard;

namespace {

AudioPolicy revision(std::uint64_t clientRevision, const char* blocked) {
  AudioPolicy policy;
  policy.protectionEnabled = true;
  policy.clientRevision = clientRevision;
  policy.blockedIds = {blocked};
  return policy;
}

}

TEST_CASE("a burst of policies coalesces to the latest one") {
  PolicyMailbox mailbox;
  for (int index = 0; index < 100; ++index) {
    mailbox.push(revision(static_cast<std::uint64_t>(index + 1), (index % 2) == 0 ? "spotify.exe" : "discord.exe"));
  }

  AudioPolicy latest;
  CHECK(mailbox.sample(latest) == 100);
  CHECK(mailbox.received() == 100);
  CHECK(mailbox.coalesced() == 99);
  REQUIRE(latest.blockedIds.size() == 1);
  CHECK(latest.blockedIds.front() == "discord.exe");
}

TEST_CASE("a stale revision is ignored") {
  PolicyMailbox mailbox;
  mailbox.push(revision(100, "discord.exe"));
  mailbox.push(revision(50, "chrome.exe"));

  AudioPolicy latest;
  CHECK(mailbox.sample(latest) == 100);
  CHECK(latest.blockedIds.front() == "discord.exe");
}

TEST_CASE("random sequences converge on the last desired policy") {
  PolicyMailbox mailbox;
  AudioPolicy last;
  std::mt19937 rng(1);
  for (int index = 0; index < 1000; ++index) {
    AudioPolicy policy;
    policy.protectionEnabled = true;
    policy.clientRevision = static_cast<std::uint64_t>(index + 1);
    if (index == 0 || (rng() % 2) == 0) policy.blockedIds.emplace_back("discord.exe");
    if ((rng() % 2) == 0) policy.blockedIds.emplace_back("spotify.exe");
    last = policy;
    mailbox.push(policy);
  }

  AudioPolicy applied;
  mailbox.sample(applied);
  CHECK(applied.blockedIds == last.blockedIds);
}
