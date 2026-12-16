#include "messaging/MessageDispatcher.hpp"
#include "messaging/Protocol.hpp"
#include "messaging/generated/ProtocolMessages.hpp"

#include <doctest/doctest.h>

#include <string>
#include <variant>
#include <vector>

using namespace shareguard;

namespace {

protocol::ClientMessage parse(const std::string& json) {
  std::string error;
  const auto message = protocol::parseClientMessage(json, error);
  REQUIRE_MESSAGE(message.has_value(), error);
  return *message;
}

std::string rejection(const std::string& json) {
  std::string error;
  const auto message = protocol::parseClientMessage(json, error);
  CHECK_FALSE(message.has_value());
  return error;
}

protocol::HelperMessage reply(const std::string& json) {
  std::string error;
  const auto message = protocol::parseHelperMessage(json, error);
  REQUIRE_MESSAGE(message.has_value(), error);
  return *message;
}

std::vector<std::string> dispatch(const std::string& json) {
  std::vector<std::string> sent;
  MessageDispatcher::Actions actions;
  actions.snapshot = [](bool) { return ProcessSnapshot{}; };
  actions.setIncludeBackground = [](bool) {};
  actions.applyPolicy = [](const AudioPolicy& policy) { return policy.clientRevision; };
  actions.capturing = [] { return false; };
  actions.startCapture = [](std::string&, std::string&) { return true; };
  actions.stopCapture = [] {};
  actions.status = [] { return statusJson(false, false, true, "SystemLoopback", 0, 0, ""); };
  actions.strategyName = [] { return "SystemLoopback"; };
  actions.blockedCount = [] { return 0; };
  actions.appIcons = [](const std::vector<std::string>& ids) {
    std::vector<std::pair<std::string, std::vector<std::uint8_t>>> icons;
    for (const std::string& id : ids) icons.emplace_back(id, std::vector<std::uint8_t>{0x89, 0x50, 0x4e, 0x47});
    return appIconsJson(icons);
  };
  actions.setLevelMeters = [&sent](bool enabled) { sent.push_back(enabled ? "meters on" : "meters off"); };
  MessageDispatcher{}.handle(json, [&](const std::string& message) { sent.push_back(message); }, actions);
  return sent;
}

protocol::HelloMessage hello(std::uint64_t version, std::optional<std::uint64_t> minimum) {
  protocol::HelloMessage message;
  message.protocolVersion = version;
  message.minProtocolVersion = minimum;
  message.client.browser = "chromium";
  return message;
}

}

TEST_SUITE("protocol messages") {
  TEST_CASE("reads the top-level type, not a key inside a nested object or string") {
    const auto message =
        parse(R"({"client":{"browser":"chromium","type":"STOP_CAPTURE"},"type":"HELLO","protocolVersion":3})");
    CHECK(std::holds_alternative<protocol::HelloMessage>(message));
    const std::string quoted = R"({"note":"\"type\":\"STOP_CAPTURE\"","type":"PING"})";
    CHECK(std::holds_alternative<protocol::PingMessage>(parse(quoted)));
  }

  TEST_CASE("reads the hello range and client") {
    const auto message = std::get<protocol::HelloMessage>(parse(
        R"({"type":"HELLO","protocolVersion":4,"minProtocolVersion":3,"client":{"browser":"firefox","extensionVersion":"0.4.0"}})"));
    CHECK(message.protocolVersion == 4);
    CHECK(message.minProtocolVersion == 3);
    CHECK(message.client.browser == "firefox");
    CHECK(message.client.extensionVersion == "0.4.0");
  }

  TEST_CASE("decodes escapes in blocked names and lowercases them") {
    const auto message = std::get<protocol::SetAudioPolicyMessage>(parse(
        R"({"type":"SET_AUDIO_POLICY","protectionEnabled":true,"blocked":["Café.exe","a\"b.exe","Discord.EXE"],"revision":7})"));
    const AudioPolicy policy = policyFromMessage(message);
    REQUIRE(policy.blockedIds.size() == 3);
    CHECK(policy.blockedIds[0] == "caf\xc3\xa9.exe");
    CHECK(policy.blockedIds[1] == "a\"b.exe");
    CHECK(policy.blockedIds[2] == "discord.exe");
    CHECK(policy.clientRevision == 7);
    CHECK(policy.protectionEnabled);
  }

  TEST_CASE("keeps protection off when the extension turns it off") {
    const auto message = std::get<protocol::SetAudioPolicyMessage>(
        parse(R"({"type":"SET_AUDIO_POLICY","protectionEnabled":false,"blocked":[],"revision":1})"));
    CHECK_FALSE(policyFromMessage(message).protectionEnabled);
  }

  TEST_CASE("rejects malformed, incomplete or mistyped messages") {
    CHECK(rejection("not json") == "Message is not a JSON object.");
    CHECK(rejection("[1,2]") == "Message is not a JSON object.");
    CHECK(rejection(R"({"type":5})") == "Message type is missing.");
    CHECK(rejection(R"({"type":"LAUNCH"})") == "Unknown message type: LAUNCH");
    CHECK(rejection(R"({"type":"SET_AUDIO_POLICY","blocked":[],"revision":1})") ==
          "SET_AUDIO_POLICY.protectionEnabled is missing.");
    CHECK_FALSE(rejection(R"({"type":"SET_AUDIO_POLICY","protectionEnabled":"no","blocked":[],"revision":1})").empty());
    CHECK_FALSE(
        rejection(R"({"type":"SET_AUDIO_POLICY","protectionEnabled":true,"blocked":"a","revision":1})").empty());
    CHECK(rejection(R"({"type":"SET_AUDIO_POLICY","protectionEnabled":true,"blocked":[1],"revision":1})") ==
          "SET_AUDIO_POLICY.blocked[0] must be a string.");
    CHECK_FALSE(
        rejection(R"({"type":"SET_AUDIO_POLICY","protectionEnabled":true,"blocked":[],"revision":-1})").empty());
    CHECK_FALSE(rejection(R"({"type":"GET_PROCESS_SNAPSHOT","includeBackground":1})").empty());
    CHECK_FALSE(rejection(R"({"type":"HELLO","protocolVersion":3,"client":{"browser":"netscape"}})").empty());
  }

  TEST_CASE("limits the size of the blocked list and of each name") {
    std::string json = R"({"type":"SET_AUDIO_POLICY","protectionEnabled":true,"revision":1,"blocked":[)";
    for (int index = 0; index <= 1024; ++index) json += (index > 0 ? ",\"a\"" : "\"a\"");
    json += "]}";
    CHECK_FALSE(rejection(json).empty());
    const std::string longName(513, 'a');
    const std::string longPolicy =
        R"({"type":"SET_AUDIO_POLICY","protectionEnabled":true,"revision":1,"blocked":[")" + longName + "\"]}";
    CHECK_FALSE(rejection(longPolicy).empty());
  }

  TEST_CASE("every message the helper sends parses against the schema") {
    ApplicationGroup group;
    group.id = "caf\xc3\xa9.exe";
    group.displayName = "Caf\xc3\xa9 \"Player\"";
    group.executableName = "Caf\xc3\xa9.exe";
    group.rootPids = {42};
    group.pids = {42, 43};
    group.audioActive = true;
    AudioFrame frame;
    frame.sequence = 9;
    frame.pcm = {1, 2, 3, 4};

    const auto snapshot = std::get<protocol::ProcessSnapshotMessage>(reply(processSnapshotJson({group})));
    REQUIRE(snapshot.processes.size() == 1);
    CHECK(snapshot.processes[0].name == group.displayName);
    CHECK(snapshot.processes[0].rootPid == 42);
    CHECK(snapshot.processes[0].processCount == 2);

    const auto frameMessage = std::get<protocol::AudioFrameMessage>(reply(audioFrameJson(frame)));
    CHECK(frameMessage.sequence == 9);
    CHECK(frameMessage.data == "AQIDBA==");

    const auto ack = std::get<protocol::HelloAckMessage>(reply(helloAckJson()));
    CHECK(ack.protocolVersion == protocol::kProtocolVersion);
    CHECK(ack.nativeVersion == kNativeVersion);
    CHECK(ack.capabilities.privacyGate);

    CHECK(std::holds_alternative<protocol::ProcessDiffMessage>(reply(processDiffJson({}, {group}))));
    CHECK(processDiffJson({group}, {group}).empty());
    CHECK(std::holds_alternative<protocol::ErrorMessage>(reply(errorJson("X", "a \"quoted\" \x01 message"))));
    CHECK(std::holds_alternative<protocol::AudioPolicyAppliedMessage>(
        reply(policyAppliedJson("AllowedProcessMix", 2, 5, true))));
    CHECK(std::holds_alternative<protocol::CaptureStartedMessage>(reply(captureStartedJson("SystemLoopback"))));
    CHECK(std::holds_alternative<protocol::CaptureStoppedMessage>(reply(captureStoppedJson("SystemLoopback"))));
    CHECK(std::holds_alternative<protocol::StatusMessage>(
        reply(statusJson(true, true, true, "SingleProcessExclusion", 1, 1, "bad \xff byte"))));
    CHECK(std::holds_alternative<protocol::StatsMessage>(reply(statsJson(EngineStats{}))));
    CHECK(std::holds_alternative<protocol::PongMessage>(reply(pongJson())));
  }

  TEST_CASE("long names and messages are clipped to the schema limits on a character boundary") {
    ApplicationGroup group;
    group.id = std::string(511, 'a') + "\xc3\xa9";
    group.displayName = std::string(600, 'n');
    group.executableName = "x.exe";
    group.rootPids = {1};
    group.pids = {1};
    const auto snapshot = std::get<protocol::ProcessSnapshotMessage>(reply(processSnapshotJson({group})));
    CHECK(snapshot.processes[0].id == std::string(511, 'a'));
    CHECK(snapshot.processes[0].name.size() == 512);
    CHECK(std::get<protocol::ErrorMessage>(reply(errorJson("X", std::string(2000, 'm')))).message.size() == 1024);
  }

  TEST_CASE("the handshake accepts any overlapping version range") {
    CHECK(negotiateProtocol(hello(protocol::kProtocolVersion, std::nullopt)) == protocol::kProtocolVersion);
    CHECK(negotiateProtocol(hello(protocol::kProtocolVersion + 5, protocol::kProtocolVersion)) ==
          protocol::kProtocolVersion);
    CHECK(negotiateProtocol(hello(protocol::kProtocolVersion + 5, protocol::kMinProtocolVersion)) ==
          protocol::kProtocolVersion);
    CHECK_FALSE(negotiateProtocol(hello(protocol::kMinProtocolVersion - 1, std::nullopt)).has_value());
    CHECK_FALSE(negotiateProtocol(hello(protocol::kProtocolVersion + 2, protocol::kProtocolVersion + 1)).has_value());
  }

  TEST_CASE("an older extension is told the protocol is unsupported") {
    const auto sent = dispatch(R"({"type":"HELLO","protocolVersion":2,"client":{"browser":"chromium"}})");
    REQUIRE(sent.size() == 1);
    CHECK(std::get<protocol::ErrorMessage>(reply(sent[0])).code == "PROTOCOL_UNSUPPORTED");
  }

  TEST_CASE("a matching hello gets the acknowledgement and a process snapshot") {
    const auto sent = dispatch(R"({"type":"HELLO","protocolVersion":3,"client":{"browser":"chromium"}})");
    REQUIRE(sent.size() == 2);
    CHECK(std::holds_alternative<protocol::HelloAckMessage>(reply(sent[0])));
    CHECK(std::holds_alternative<protocol::ProcessSnapshotMessage>(reply(sent[1])));
  }

  TEST_CASE("an unknown message gets an invalid message error") {
    const auto sent = dispatch(R"({"type":"LAUNCH"})");
    REQUIRE(sent.size() == 1);
    CHECK(std::get<protocol::ErrorMessage>(reply(sent[0])).code == "INVALID_MESSAGE");
  }
}

TEST_CASE("reads the mute all flag of a policy") {
  const std::string muted =
      R"({"type":"SET_AUDIO_POLICY","protectionEnabled":false,"blocked":[],"revision":2,"muteAll":true})";
  const auto message = std::get<protocol::SetAudioPolicyMessage>(parse(muted));
  CHECK(policyFromMessage(message).muteAll);
  const std::string plain = R"({"type":"SET_AUDIO_POLICY","protectionEnabled":true,"blocked":[],"revision":3})";
  CHECK_FALSE(policyFromMessage(std::get<protocol::SetAudioPolicyMessage>(parse(plain))).muteAll);
}

TEST_SUITE("protocol messages") {
  TEST_CASE("answers an icon request with one entry per application") {
    const std::vector<std::string> sent = dispatch(R"({"type":"GET_APP_ICONS","ids":["spotify.exe","code.exe"]})");
    REQUIRE(sent.size() == 1);
    const auto message = std::get<protocol::AppIconsMessage>(reply(sent[0]));
    REQUIRE(message.icons.size() == 2);
    CHECK(message.icons[0].id == "spotify.exe");
    CHECK(message.icons[0].png == "iVBORw==");
  }

  TEST_CASE("leaves out an icon that is too large instead of sending a broken message") {
    const std::vector<std::uint8_t> huge(20000, 1);
    const auto message = std::get<protocol::AppIconsMessage>(reply(appIconsJson({{"big.exe", huge}})));
    REQUIRE(message.icons.size() == 1);
    CHECK(message.icons[0].png.empty());
  }

  TEST_CASE("turns level meters on and off and reports levels") {
    CHECK(dispatch(R"({"type":"SET_LEVEL_METERS","enabled":true})") == std::vector<std::string>{"meters on"});
    CHECK(dispatch(R"({"type":"SET_LEVEL_METERS","enabled":false})") == std::vector<std::string>{"meters off"});
    const auto message = std::get<protocol::AudioLevelsMessage>(reply(audioLevelsJson({{"spotify.exe", 67}})));
    REQUIRE(message.levels.size() == 1);
    CHECK(message.levels[0].level == 67);
  }

  TEST_CASE("refuses an icon request for too many applications") {
    std::string ids;
    for (int index = 0; index < 33; ++index) ids += (index == 0 ? "\"a" : ",\"a") + std::to_string(index) + "\"";
    const std::string json = R"({"type":"GET_APP_ICONS","ids":[)" + ids + "]}";
    CHECK_FALSE(rejection(json).empty());
  }
}
