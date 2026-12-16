#include "messaging/InboundMessage.hpp"

#include <doctest/doctest.h>

#include <string>

using namespace shareguard;

namespace {

InboundMessage parse(const std::string& json) {
  std::string error;
  const auto message = parseInboundMessage(json, error);
  REQUIRE_MESSAGE(message.has_value(), error);
  return *message;
}

std::string rejection(const std::string& json) {
  std::string error;
  const auto message = parseInboundMessage(json, error);
  CHECK_FALSE(message.has_value());
  return error;
}

}

TEST_SUITE("inbound messages") {
  TEST_CASE("reads the top-level type, not a key inside a nested object or string") {
    CHECK(parse(R"({"client":{"type":"STOP_CAPTURE"},"type":"HELLO","protocolVersion":2})").type == "HELLO");
    CHECK(parse(R"({"note":"\"type\":\"STOP_CAPTURE\"","type":"PING"})").type == "PING");
  }

  TEST_CASE("reads the hello version and browser") {
    const InboundMessage hello = parse(R"({"type":"HELLO","protocolVersion":2,"client":{"browser":"chromium"}})");
    CHECK(hello.protocolVersion == 2);
    CHECK(hello.browser == "chromium");
  }

  TEST_CASE("decodes escapes in blocked names and lowercases them") {
    const InboundMessage policy =
        parse(R"({"type":"SET_AUDIO_POLICY","blocked":["Caf\u00e9.exe","a\"b.exe","Discord.EXE"],"revision":7})");
    REQUIRE(policy.policy.blockedIds.size() == 3);
    CHECK(policy.policy.blockedIds[0] == "caf\xc3\xa9.exe");
    CHECK(policy.policy.blockedIds[1] == "a\"b.exe");
    CHECK(policy.policy.blockedIds[2] == "discord.exe");
    CHECK(policy.policy.clientRevision == 7);
    CHECK(policy.policy.protectionEnabled);
  }

  TEST_CASE("keeps protection off when the extension turns it off") {
    CHECK_FALSE(
        parse(R"({"type":"SET_AUDIO_POLICY","protectionEnabled":false,"blocked":[]})").policy.protectionEnabled);
  }

  TEST_CASE("rejects malformed or mistyped messages") {
    CHECK(rejection("not json") == "Message is not a JSON object.");
    CHECK(rejection("[1,2]") == "Message is not a JSON object.");
    CHECK(rejection(R"({"type":5})") == "Message type is missing.");
    CHECK_FALSE(rejection(R"({"type":"SET_AUDIO_POLICY","protectionEnabled":"no"})").empty());
    CHECK_FALSE(rejection(R"({"type":"SET_AUDIO_POLICY","blocked":"discord.exe"})").empty());
    CHECK_FALSE(rejection(R"({"type":"SET_AUDIO_POLICY","blocked":[1]})").empty());
    CHECK_FALSE(rejection(R"({"type":"SET_AUDIO_POLICY","revision":-1})").empty());
    CHECK_FALSE(rejection(R"({"type":"GET_PROCESS_SNAPSHOT","includeBackground":1})").empty());
  }

  TEST_CASE("limits the size of the blocked list") {
    std::string json = R"({"type":"SET_AUDIO_POLICY","blocked":[)";
    for (std::size_t index = 0; index <= kMaxBlockedApplications; ++index) json += (index > 0 ? ",\"a\"" : "\"a\"");
    json += "]}";
    CHECK_FALSE(rejection(json).empty());
  }
}
