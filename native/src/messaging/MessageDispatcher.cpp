#include "messaging/MessageDispatcher.hpp"

#include "logging/Logger.hpp"
#include "messaging/Protocol.hpp"
#include "process/ProcessModel.hpp"

#include <type_traits>
#include <variant>

namespace shareguard {

AudioPolicy policyFromMessage(const protocol::SetAudioPolicyMessage& message) {
  AudioPolicy policy;
  policy.protectionEnabled = message.protectionEnabled;
  policy.clientRevision = message.revision;
  policy.muteAll = message.muteAll.value_or(false);
  policy.blockedIds.reserve(message.blocked.size());
  for (const std::string& identity : message.blocked) {
    policy.blockedIds.push_back(normalizeIdentity(identity));
  }
  return policy;
}

void MessageDispatcher::handle(const std::string& json, const std::function<void(const std::string&)>& send,
                               Actions& actions) {
  std::string parseError;
  const std::optional<protocol::ClientMessage> message = protocol::parseClientMessage(json, parseError);
  if (!message) {
    send(errorJson("INVALID_MESSAGE", parseError));
    return;
  }

  std::visit(
      [&](const auto& request) {
        using Request = std::decay_t<decltype(request)>;
        if constexpr (std::is_same_v<Request, protocol::HelloMessage>) {
          const std::optional<std::uint64_t> version = negotiateProtocol(request);
          if (!version) {
            send(errorJson("PROTOCOL_UNSUPPORTED",
                           "The ShareGuard extension and native helper do not share a protocol version. Update the "
                           "older one."));
            return;
          }
          Logger::info("client browser=" + request.client.browser + " extension=" +
                       request.client.extensionVersion.value_or("unknown") + " protocol=" + std::to_string(*version));
          send(helloAckJson());
          send(processSnapshotJson(actions.snapshot(false).groups));
        } else if constexpr (std::is_same_v<Request, protocol::PingMessage>) {
          send(pongJson());
        } else if constexpr (std::is_same_v<Request, protocol::GetStatusMessage>) {
          send(actions.status());
        } else if constexpr (std::is_same_v<Request, protocol::GetProcessSnapshotMessage>) {
          const bool includeBackground = request.includeBackground.value_or(false);
          actions.setIncludeBackground(includeBackground);
          send(processSnapshotJson(actions.snapshot(includeBackground).groups));
        } else if constexpr (std::is_same_v<Request, protocol::GetAppIconsMessage>) {
          if (actions.appIcons) send(actions.appIcons(request.ids));
        } else if constexpr (std::is_same_v<Request, protocol::SetLevelMetersMessage>) {
          if (actions.setLevelMeters) actions.setLevelMeters(request.enabled);
        } else if constexpr (std::is_same_v<Request, protocol::SetAudioPolicyMessage>) {
          const std::uint64_t revision = actions.applyPolicy(policyFromMessage(request));
          const bool live = actions.capturing && actions.capturing();
          send(policyAppliedJson(actions.strategyName(), actions.blockedCount(), revision, !live));
        } else if constexpr (std::is_same_v<Request, protocol::StartCaptureMessage>) {
          std::string code;
          std::string error;
          if (!actions.startCapture(code, error)) {
            send(errorJson(code.empty() ? "AUDIO_INITIALIZATION_FAILED" : code, error));
            return;
          }
          send(captureStartedJson(actions.strategyName()));
        } else if constexpr (std::is_same_v<Request, protocol::StopCaptureMessage>) {
          actions.stopCapture();
          send(captureStoppedJson(actions.strategyName()));
        }
      },
      *message);
}

}
