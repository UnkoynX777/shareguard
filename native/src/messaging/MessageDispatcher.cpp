#include "messaging/MessageDispatcher.hpp"

#include "logging/Logger.hpp"
#include "messaging/InboundMessage.hpp"
#include "messaging/Protocol.hpp"
#include "process/ProcessModel.hpp"

namespace shareguard {

void MessageDispatcher::handle(const std::string& json, const std::function<void(const std::string&)>& send,
                               Actions& actions) {
  std::string parseError;
  const std::optional<InboundMessage> message = parseInboundMessage(json, parseError);
  if (!message) {
    send(errorJson("INVALID_MESSAGE", parseError));
    return;
  }
  const std::string& type = message->type;

  if (type == "HELLO") {
    if (message->protocolVersion != kProtocolVersion) {
      send(errorJson("PROTOCOL_VERSION_MISMATCH",
                     "ShareGuard extension and native helper do not match. Install the same release for both."));
      return;
    }
    if (!message->browser.empty()) Logger::info("client browser: " + message->browser);
    send(helloAckJson());
    send(processSnapshotJson(actions.snapshot(false).groups));
    return;
  }
  if (type == "PING") {
    send("{\"type\":\"PONG\"}");
    return;
  }
  if (type == "GET_STATUS") {
    send(actions.status());
    return;
  }
  if (type == "GET_PROCESS_SNAPSHOT") {
    actions.setIncludeBackground(message->includeBackground);
    send(processSnapshotJson(actions.snapshot(message->includeBackground).groups));
    return;
  }
  if (type == "SET_AUDIO_POLICY") {
    const std::uint64_t revision = actions.applyPolicy(message->policy);
    const bool live = actions.capturing && actions.capturing();
    const char* strategy = actions.strategyName();
    send(policyAppliedJson(strategy, actions.blockedCount(), revision, !live));
    return;
  }
  if (type == "START_CAPTURE") {
    std::string code;
    std::string error;
    if (!actions.startCapture(code, error)) {
      send(errorJson(code.empty() ? "AUDIO_INITIALIZATION_FAILED" : code, error));
      return;
    }
    send(captureStateJson("CAPTURE_STARTED", actions.strategyName()));
    return;
  }
  if (type == "STOP_CAPTURE") {
    actions.stopCapture();
    send(captureStateJson("CAPTURE_STOPPED", actions.strategyName()));
    return;
  }
  send(errorJson("PROTOCOL_VERSION_MISMATCH", "Unknown message type."));
}

}
