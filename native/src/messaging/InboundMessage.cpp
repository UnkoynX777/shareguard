#include "messaging/InboundMessage.hpp"

#include "messaging/Protocol.hpp"

#include <nlohmann/json.hpp>

namespace shareguard {
namespace {

using Json = nlohmann::json;

bool readOptionalBool(const Json& root, const char* key, bool& value, std::string& error) {
  const auto field = root.find(key);
  if (field == root.end()) return true;
  if (!field->is_boolean()) {
    error = std::string(key) + " must be a boolean.";
    return false;
  }
  value = field->get<bool>();
  return true;
}

bool readPolicy(const Json& root, AudioPolicy& policy, std::string& error) {
  if (!readOptionalBool(root, "protectionEnabled", policy.protectionEnabled, error)) return false;
  const auto blocked = root.find("blocked");
  if (blocked != root.end()) {
    if (!blocked->is_array() || blocked->size() > kMaxBlockedApplications) {
      error = "blocked must be a list of at most " + std::to_string(kMaxBlockedApplications) + " names.";
      return false;
    }
    for (const Json& item : *blocked) {
      if (!item.is_string() || item.get_ref<const std::string&>().size() > kMaxIdentityLength) {
        error = "blocked must contain application names.";
        return false;
      }
      policy.blockedIds.push_back(normalizeIdentity(item.get<std::string>()));
    }
  }
  const auto revision = root.find("revision");
  if (revision != root.end()) {
    if (!revision->is_number_unsigned()) {
      error = "revision must be a non-negative integer.";
      return false;
    }
    policy.clientRevision = revision->get<std::uint64_t>();
  }
  return true;
}

}

std::optional<InboundMessage> parseInboundMessage(const std::string& json, std::string& error) {
  const Json root = Json::parse(json, nullptr, false);
  if (root.is_discarded() || !root.is_object()) {
    error = "Message is not a JSON object.";
    return std::nullopt;
  }
  const auto type = root.find("type");
  if (type == root.end() || !type->is_string()) {
    error = "Message type is missing.";
    return std::nullopt;
  }

  InboundMessage message;
  message.type = type->get<std::string>();
  if (message.type == "HELLO") {
    const auto version = root.find("protocolVersion");
    if (version != root.end() && version->is_number_integer()) message.protocolVersion = version->get<int>();
    const auto client = root.find("client");
    if (client != root.end() && client->is_object()) {
      const auto browser = client->find("browser");
      if (browser != client->end() && browser->is_string()) message.browser = browser->get<std::string>();
    }
  } else if (message.type == "GET_PROCESS_SNAPSHOT") {
    if (!readOptionalBool(root, "includeBackground", message.includeBackground, error)) return std::nullopt;
  } else if (message.type == "SET_AUDIO_POLICY") {
    if (!readPolicy(root, message.policy, error)) return std::nullopt;
  }
  return message;
}

}
