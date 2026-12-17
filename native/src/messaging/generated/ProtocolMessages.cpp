// clang-format off
// Generated from protocol/messages.json by scripts/generate-protocol.mjs. Do not edit.
#include "messaging/generated/ProtocolMessages.hpp"

#include <nlohmann/json.hpp>

#include <initializer_list>

namespace shareguard::protocol {
namespace {

using Json = nlohmann::json;

bool fail(std::string& error, const std::string& path, const char* problem) {
  error = path + " " + problem;
  return false;
}

const Json* member(const Json& object, const char* key) {
  const auto found = object.find(key);
  return found == object.end() ? nullptr : &*found;
}

bool readValue(const Json& value, const std::string& path, std::string& out, std::size_t maxLength, std::string& error) {
  if (!value.is_string()) return fail(error, path, "must be a string.");
  const std::string& text = value.get_ref<const std::string&>();
  if (text.size() > maxLength) return fail(error, path, "is too long.");
  out = text;
  return true;
}

bool readValue(const Json& value, const std::string& path, bool& out, std::string& error) {
  if (!value.is_boolean()) return fail(error, path, "must be a boolean.");
  out = value.get<bool>();
  return true;
}

bool readValue(const Json& value, const std::string& path, std::uint64_t& out, std::string& error) {
  if (!value.is_number_unsigned()) return fail(error, path, "must be a non-negative integer.");
  out = value.get<std::uint64_t>();
  return true;
}

bool readValue(const Json& value, const std::string& path, std::int64_t& out, std::string& error) {
  if (!value.is_number_integer()) return fail(error, path, "must be an integer.");
  out = value.get<std::int64_t>();
  return true;
}

bool readValue(const Json& value, const std::string& path, double& out, std::string& error) {
  if (!value.is_number()) return fail(error, path, "must be a number.");
  out = value.get<double>();
  return true;
}

bool readEnum(const Json& value, const std::string& path, std::string& out, std::initializer_list<const char*> values,
              std::string& error) {
  if (!value.is_string()) return fail(error, path, "must be a string.");
  const std::string& text = value.get_ref<const std::string&>();
  for (const char* candidate : values) {
    if (text == candidate) {
      out = text;
      return true;
    }
  }
  return fail(error, path, "has an unknown value.");
}

template <typename T, typename Reader>
bool readList(const Json& value, const std::string& path, std::vector<T>& out, std::size_t maxItems, std::string& error,
              Reader reader) {
  if (!value.is_array()) return fail(error, path, "must be a list.");
  if (value.size() > maxItems) return fail(error, path, "has too many items.");
  out.clear();
  out.reserve(value.size());
  for (std::size_t index = 0; index < value.size(); ++index) {
    T item{};
    if (!reader(value[index], path + "[" + std::to_string(index) + "]", item)) return false;
    out.push_back(std::move(item));
  }
  return true;
}

template <typename T, typename Writer>
Json writeList(const std::vector<T>& values, Writer writer) {
  Json list = Json::array();
  for (const T& value : values) list.push_back(writer(value));
  return list;
}

bool read(const Json& value, const std::string& path, ClientInfo& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "browser")) {
    if (!readEnum(*field, path + ".browser", out.browser, {"chromium", "firefox"}, error)) return false;
  } else {
    return fail(error, path + ".browser", "is missing.");
  }
  if (const Json* field = member(value, "extensionVersion")) {
    out.extensionVersion.emplace();
    if (!readValue(*field, path + ".extensionVersion", *out.extensionVersion, 32, error)) return false;
  }
  return true;
}

Json write(const ClientInfo& value) {
  Json json = Json::object();
  json["browser"] = Json(value.browser);
  if (value.extensionVersion) json["extensionVersion"] = Json(*value.extensionVersion);
  return json;
}

bool read(const Json& value, const std::string& path, Capabilities& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "processLoopback")) {
    if (!readValue(*field, path + ".processLoopback", out.processLoopback, error)) return false;
  } else {
    return fail(error, path + ".processLoopback", "is missing.");
  }
  if (const Json* field = member(value, "deviceIndependentCapture")) {
    if (!readValue(*field, path + ".deviceIndependentCapture", out.deviceIndependentCapture, error)) return false;
  } else {
    return fail(error, path + ".deviceIndependentCapture", "is missing.");
  }
  if (const Json* field = member(value, "privacyGate")) {
    if (!readValue(*field, path + ".privacyGate", out.privacyGate, error)) return false;
  } else {
    return fail(error, path + ".privacyGate", "is missing.");
  }
  if (const Json* field = member(value, "architecture")) {
    if (!readValue(*field, path + ".architecture", out.architecture, 16, error)) return false;
  } else {
    return fail(error, path + ".architecture", "is missing.");
  }
  if (const Json* field = member(value, "windowsBuild")) {
    if (!readValue(*field, path + ".windowsBuild", out.windowsBuild, error)) return false;
  } else {
    return fail(error, path + ".windowsBuild", "is missing.");
  }
  if (const Json* field = member(value, "remoteSession")) {
    if (!readValue(*field, path + ".remoteSession", out.remoteSession, error)) return false;
  } else {
    return fail(error, path + ".remoteSession", "is missing.");
  }
  if (const Json* field = member(value, "outputDevice")) {
    if (!readValue(*field, path + ".outputDevice", out.outputDevice, error)) return false;
  } else {
    return fail(error, path + ".outputDevice", "is missing.");
  }
  return true;
}

Json write(const Capabilities& value) {
  Json json = Json::object();
  json["processLoopback"] = Json(value.processLoopback);
  json["deviceIndependentCapture"] = Json(value.deviceIndependentCapture);
  json["privacyGate"] = Json(value.privacyGate);
  json["architecture"] = Json(value.architecture);
  json["windowsBuild"] = Json(value.windowsBuild);
  json["remoteSession"] = Json(value.remoteSession);
  json["outputDevice"] = Json(value.outputDevice);
  return json;
}

bool read(const Json& value, const std::string& path, ProcessInfo& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "id")) {
    if (!readValue(*field, path + ".id", out.id, 512, error)) return false;
  } else {
    return fail(error, path + ".id", "is missing.");
  }
  if (const Json* field = member(value, "rootPid")) {
    if (!readValue(*field, path + ".rootPid", out.rootPid, error)) return false;
  } else {
    return fail(error, path + ".rootPid", "is missing.");
  }
  if (const Json* field = member(value, "name")) {
    if (!readValue(*field, path + ".name", out.name, 512, error)) return false;
  } else {
    return fail(error, path + ".name", "is missing.");
  }
  if (const Json* field = member(value, "executable")) {
    if (!readValue(*field, path + ".executable", out.executable, 512, error)) return false;
  } else {
    return fail(error, path + ".executable", "is missing.");
  }
  if (const Json* field = member(value, "audioActive")) {
    if (!readValue(*field, path + ".audioActive", out.audioActive, error)) return false;
  } else {
    return fail(error, path + ".audioActive", "is missing.");
  }
  if (const Json* field = member(value, "processCount")) {
    if (!readValue(*field, path + ".processCount", out.processCount, error)) return false;
  } else {
    return fail(error, path + ".processCount", "is missing.");
  }
  return true;
}

Json write(const ProcessInfo& value) {
  Json json = Json::object();
  json["id"] = Json(value.id);
  json["rootPid"] = Json(value.rootPid);
  json["name"] = Json(value.name);
  json["executable"] = Json(value.executable);
  json["audioActive"] = Json(value.audioActive);
  json["processCount"] = Json(value.processCount);
  return json;
}

bool read(const Json& value, const std::string& path, AppIcon& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "id")) {
    if (!readValue(*field, path + ".id", out.id, 512, error)) return false;
  } else {
    return fail(error, path + ".id", "is missing.");
  }
  if (const Json* field = member(value, "png")) {
    if (!readValue(*field, path + ".png", out.png, 16384, error)) return false;
  } else {
    return fail(error, path + ".png", "is missing.");
  }
  return true;
}

Json write(const AppIcon& value) {
  Json json = Json::object();
  json["id"] = Json(value.id);
  json["png"] = Json(value.png);
  return json;
}

bool read(const Json& value, const std::string& path, AppLevel& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "id")) {
    if (!readValue(*field, path + ".id", out.id, 512, error)) return false;
  } else {
    return fail(error, path + ".id", "is missing.");
  }
  if (const Json* field = member(value, "level")) {
    if (!readValue(*field, path + ".level", out.level, error)) return false;
  } else {
    return fail(error, path + ".level", "is missing.");
  }
  return true;
}

Json write(const AppLevel& value) {
  Json json = Json::object();
  json["id"] = Json(value.id);
  json["level"] = Json(value.level);
  return json;
}

bool read(const Json& value, const std::string& path, HelloMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "protocolVersion")) {
    if (!readValue(*field, path + ".protocolVersion", out.protocolVersion, error)) return false;
  } else {
    return fail(error, path + ".protocolVersion", "is missing.");
  }
  if (const Json* field = member(value, "minProtocolVersion")) {
    out.minProtocolVersion.emplace();
    if (!readValue(*field, path + ".minProtocolVersion", *out.minProtocolVersion, error)) return false;
  }
  if (const Json* field = member(value, "client")) {
    if (!read(*field, path + ".client", out.client, error)) return false;
  } else {
    return fail(error, path + ".client", "is missing.");
  }
  return true;
}

Json write(const HelloMessage& value) {
  Json json = Json::object();
  json["type"] = "HELLO";
  json["protocolVersion"] = Json(value.protocolVersion);
  if (value.minProtocolVersion) json["minProtocolVersion"] = Json(*value.minProtocolVersion);
  json["client"] = write(value.client);
  return json;
}

bool read(const Json& value, const std::string& path, GetProcessSnapshotMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "includeBackground")) {
    out.includeBackground.emplace();
    if (!readValue(*field, path + ".includeBackground", *out.includeBackground, error)) return false;
  }
  return true;
}

Json write(const GetProcessSnapshotMessage& value) {
  Json json = Json::object();
  json["type"] = "GET_PROCESS_SNAPSHOT";
  if (value.includeBackground) json["includeBackground"] = Json(*value.includeBackground);
  return json;
}

bool read(const Json& value, const std::string& path, GetAppIconsMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "ids")) {
    if (!readList(*field, path + ".ids", out.ids, 32, error, [&](const Json& item, const std::string& itemPath, auto& out) { return readValue(item, itemPath, out, 512, error); })) return false;
  } else {
    return fail(error, path + ".ids", "is missing.");
  }
  return true;
}

Json write(const GetAppIconsMessage& value) {
  Json json = Json::object();
  json["type"] = "GET_APP_ICONS";
  json["ids"] = writeList(value.ids, [](const auto& item) { return Json(item); });
  return json;
}

bool read(const Json& value, const std::string& path, SetLevelMetersMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "enabled")) {
    if (!readValue(*field, path + ".enabled", out.enabled, error)) return false;
  } else {
    return fail(error, path + ".enabled", "is missing.");
  }
  return true;
}

Json write(const SetLevelMetersMessage& value) {
  Json json = Json::object();
  json["type"] = "SET_LEVEL_METERS";
  json["enabled"] = Json(value.enabled);
  return json;
}

bool read(const Json& value, const std::string& path, SetAudioPolicyMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "protectionEnabled")) {
    if (!readValue(*field, path + ".protectionEnabled", out.protectionEnabled, error)) return false;
  } else {
    return fail(error, path + ".protectionEnabled", "is missing.");
  }
  if (const Json* field = member(value, "blocked")) {
    if (!readList(*field, path + ".blocked", out.blocked, 1024, error, [&](const Json& item, const std::string& itemPath, auto& out) { return readValue(item, itemPath, out, 512, error); })) return false;
  } else {
    return fail(error, path + ".blocked", "is missing.");
  }
  if (const Json* field = member(value, "revision")) {
    if (!readValue(*field, path + ".revision", out.revision, error)) return false;
  } else {
    return fail(error, path + ".revision", "is missing.");
  }
  if (const Json* field = member(value, "muteAll")) {
    out.muteAll.emplace();
    if (!readValue(*field, path + ".muteAll", *out.muteAll, error)) return false;
  }
  return true;
}

Json write(const SetAudioPolicyMessage& value) {
  Json json = Json::object();
  json["type"] = "SET_AUDIO_POLICY";
  json["protectionEnabled"] = Json(value.protectionEnabled);
  json["blocked"] = writeList(value.blocked, [](const auto& item) { return Json(item); });
  json["revision"] = Json(value.revision);
  if (value.muteAll) json["muteAll"] = Json(*value.muteAll);
  return json;
}

bool read(const Json& value, const std::string& path, [[maybe_unused]] StartCaptureMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  return true;
}

Json write([[maybe_unused]] const StartCaptureMessage& value) {
  Json json = Json::object();
  json["type"] = "START_CAPTURE";
  return json;
}

bool read(const Json& value, const std::string& path, [[maybe_unused]] StopCaptureMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  return true;
}

Json write([[maybe_unused]] const StopCaptureMessage& value) {
  Json json = Json::object();
  json["type"] = "STOP_CAPTURE";
  return json;
}

bool read(const Json& value, const std::string& path, [[maybe_unused]] GetStatusMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  return true;
}

Json write([[maybe_unused]] const GetStatusMessage& value) {
  Json json = Json::object();
  json["type"] = "GET_STATUS";
  return json;
}

bool read(const Json& value, const std::string& path, [[maybe_unused]] PingMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  return true;
}

Json write([[maybe_unused]] const PingMessage& value) {
  Json json = Json::object();
  json["type"] = "PING";
  return json;
}

bool read(const Json& value, const std::string& path, HelloAckMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "protocolVersion")) {
    if (!readValue(*field, path + ".protocolVersion", out.protocolVersion, error)) return false;
  } else {
    return fail(error, path + ".protocolVersion", "is missing.");
  }
  if (const Json* field = member(value, "minProtocolVersion")) {
    if (!readValue(*field, path + ".minProtocolVersion", out.minProtocolVersion, error)) return false;
  } else {
    return fail(error, path + ".minProtocolVersion", "is missing.");
  }
  if (const Json* field = member(value, "nativeVersion")) {
    if (!readValue(*field, path + ".nativeVersion", out.nativeVersion, 32, error)) return false;
  } else {
    return fail(error, path + ".nativeVersion", "is missing.");
  }
  if (const Json* field = member(value, "capabilities")) {
    if (!read(*field, path + ".capabilities", out.capabilities, error)) return false;
  } else {
    return fail(error, path + ".capabilities", "is missing.");
  }
  return true;
}

Json write(const HelloAckMessage& value) {
  Json json = Json::object();
  json["type"] = "HELLO_ACK";
  json["protocolVersion"] = Json(value.protocolVersion);
  json["minProtocolVersion"] = Json(value.minProtocolVersion);
  json["nativeVersion"] = Json(value.nativeVersion);
  json["capabilities"] = write(value.capabilities);
  return json;
}

bool read(const Json& value, const std::string& path, ProcessSnapshotMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "processes")) {
    if (!readList(*field, path + ".processes", out.processes, 4096, error, [&](const Json& item, const std::string& itemPath, auto& out) { return read(item, itemPath, out, error); })) return false;
  } else {
    return fail(error, path + ".processes", "is missing.");
  }
  return true;
}

Json write(const ProcessSnapshotMessage& value) {
  Json json = Json::object();
  json["type"] = "PROCESS_SNAPSHOT";
  json["processes"] = writeList(value.processes, [](const auto& item) { return write(item); });
  return json;
}

bool read(const Json& value, const std::string& path, ProcessDiffMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "added")) {
    if (!readList(*field, path + ".added", out.added, 4096, error, [&](const Json& item, const std::string& itemPath, auto& out) { return read(item, itemPath, out, error); })) return false;
  } else {
    return fail(error, path + ".added", "is missing.");
  }
  if (const Json* field = member(value, "removed")) {
    if (!readList(*field, path + ".removed", out.removed, 4096, error, [&](const Json& item, const std::string& itemPath, auto& out) { return readValue(item, itemPath, out, 512, error); })) return false;
  } else {
    return fail(error, path + ".removed", "is missing.");
  }
  if (const Json* field = member(value, "updated")) {
    if (!readList(*field, path + ".updated", out.updated, 4096, error, [&](const Json& item, const std::string& itemPath, auto& out) { return read(item, itemPath, out, error); })) return false;
  } else {
    return fail(error, path + ".updated", "is missing.");
  }
  return true;
}

Json write(const ProcessDiffMessage& value) {
  Json json = Json::object();
  json["type"] = "PROCESS_DIFF";
  json["added"] = writeList(value.added, [](const auto& item) { return write(item); });
  json["removed"] = writeList(value.removed, [](const auto& item) { return Json(item); });
  json["updated"] = writeList(value.updated, [](const auto& item) { return write(item); });
  return json;
}

bool read(const Json& value, const std::string& path, AppIconsMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "icons")) {
    if (!readList(*field, path + ".icons", out.icons, 32, error, [&](const Json& item, const std::string& itemPath, auto& out) { return read(item, itemPath, out, error); })) return false;
  } else {
    return fail(error, path + ".icons", "is missing.");
  }
  return true;
}

Json write(const AppIconsMessage& value) {
  Json json = Json::object();
  json["type"] = "APP_ICONS";
  json["icons"] = writeList(value.icons, [](const auto& item) { return write(item); });
  return json;
}

bool read(const Json& value, const std::string& path, AudioLevelsMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "levels")) {
    if (!readList(*field, path + ".levels", out.levels, 4096, error, [&](const Json& item, const std::string& itemPath, auto& out) { return read(item, itemPath, out, error); })) return false;
  } else {
    return fail(error, path + ".levels", "is missing.");
  }
  return true;
}

Json write(const AudioLevelsMessage& value) {
  Json json = Json::object();
  json["type"] = "AUDIO_LEVELS";
  json["levels"] = writeList(value.levels, [](const auto& item) { return write(item); });
  return json;
}

bool read(const Json& value, const std::string& path, AudioPolicyAppliedMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "captureStrategy")) {
    if (!readEnum(*field, path + ".captureStrategy", out.captureStrategy, {"SystemLoopback", "SingleProcessExclusion", "AllowedProcessMix", "Muted"}, error)) return false;
  } else {
    return fail(error, path + ".captureStrategy", "is missing.");
  }
  if (const Json* field = member(value, "blockedCount")) {
    if (!readValue(*field, path + ".blockedCount", out.blockedCount, error)) return false;
  } else {
    return fail(error, path + ".blockedCount", "is missing.");
  }
  if (const Json* field = member(value, "revision")) {
    if (!readValue(*field, path + ".revision", out.revision, error)) return false;
  } else {
    return fail(error, path + ".revision", "is missing.");
  }
  if (const Json* field = member(value, "settled")) {
    if (!readValue(*field, path + ".settled", out.settled, error)) return false;
  } else {
    return fail(error, path + ".settled", "is missing.");
  }
  return true;
}

Json write(const AudioPolicyAppliedMessage& value) {
  Json json = Json::object();
  json["type"] = "AUDIO_POLICY_APPLIED";
  json["captureStrategy"] = Json(value.captureStrategy);
  json["blockedCount"] = Json(value.blockedCount);
  json["revision"] = Json(value.revision);
  json["settled"] = Json(value.settled);
  return json;
}

bool read(const Json& value, const std::string& path, AudioFrameMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "sequence")) {
    if (!readValue(*field, path + ".sequence", out.sequence, error)) return false;
  } else {
    return fail(error, path + ".sequence", "is missing.");
  }
  if (const Json* field = member(value, "sampleRate")) {
    if (!readValue(*field, path + ".sampleRate", out.sampleRate, error)) return false;
  } else {
    return fail(error, path + ".sampleRate", "is missing.");
  }
  if (const Json* field = member(value, "channels")) {
    if (!readValue(*field, path + ".channels", out.channels, error)) return false;
  } else {
    return fail(error, path + ".channels", "is missing.");
  }
  if (const Json* field = member(value, "format")) {
    if (!readEnum(*field, path + ".format", out.format, {"s16le"}, error)) return false;
  } else {
    return fail(error, path + ".format", "is missing.");
  }
  if (const Json* field = member(value, "data")) {
    if (!readValue(*field, path + ".data", out.data, 65536, error)) return false;
  } else {
    return fail(error, path + ".data", "is missing.");
  }
  return true;
}

Json write(const AudioFrameMessage& value) {
  Json json = Json::object();
  json["type"] = "AUDIO_FRAME";
  json["sequence"] = Json(value.sequence);
  json["sampleRate"] = Json(value.sampleRate);
  json["channels"] = Json(value.channels);
  json["format"] = Json(value.format);
  json["data"] = Json(value.data);
  return json;
}

bool read(const Json& value, const std::string& path, CaptureStartedMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "captureStrategy")) {
    if (!readEnum(*field, path + ".captureStrategy", out.captureStrategy, {"SystemLoopback", "SingleProcessExclusion", "AllowedProcessMix", "Muted"}, error)) return false;
  } else {
    return fail(error, path + ".captureStrategy", "is missing.");
  }
  return true;
}

Json write(const CaptureStartedMessage& value) {
  Json json = Json::object();
  json["type"] = "CAPTURE_STARTED";
  json["captureStrategy"] = Json(value.captureStrategy);
  return json;
}

bool read(const Json& value, const std::string& path, CaptureStoppedMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "captureStrategy")) {
    if (!readEnum(*field, path + ".captureStrategy", out.captureStrategy, {"SystemLoopback", "SingleProcessExclusion", "AllowedProcessMix", "Muted"}, error)) return false;
  } else {
    return fail(error, path + ".captureStrategy", "is missing.");
  }
  return true;
}

Json write(const CaptureStoppedMessage& value) {
  Json json = Json::object();
  json["type"] = "CAPTURE_STOPPED";
  json["captureStrategy"] = Json(value.captureStrategy);
  return json;
}

bool read(const Json& value, const std::string& path, StatusMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "capturing")) {
    if (!readValue(*field, path + ".capturing", out.capturing, error)) return false;
  } else {
    return fail(error, path + ".capturing", "is missing.");
  }
  if (const Json* field = member(value, "sharing")) {
    if (!readValue(*field, path + ".sharing", out.sharing, error)) return false;
  } else {
    return fail(error, path + ".sharing", "is missing.");
  }
  if (const Json* field = member(value, "protectionEnabled")) {
    if (!readValue(*field, path + ".protectionEnabled", out.protectionEnabled, error)) return false;
  } else {
    return fail(error, path + ".protectionEnabled", "is missing.");
  }
  if (const Json* field = member(value, "captureStrategy")) {
    if (!readEnum(*field, path + ".captureStrategy", out.captureStrategy, {"SystemLoopback", "SingleProcessExclusion", "AllowedProcessMix", "Muted"}, error)) return false;
  } else {
    return fail(error, path + ".captureStrategy", "is missing.");
  }
  if (const Json* field = member(value, "blockedCount")) {
    if (!readValue(*field, path + ".blockedCount", out.blockedCount, error)) return false;
  } else {
    return fail(error, path + ".blockedCount", "is missing.");
  }
  if (const Json* field = member(value, "activeSourceCount")) {
    if (!readValue(*field, path + ".activeSourceCount", out.activeSourceCount, error)) return false;
  } else {
    return fail(error, path + ".activeSourceCount", "is missing.");
  }
  if (const Json* field = member(value, "lastError")) {
    if (!readValue(*field, path + ".lastError", out.lastError, 1024, error)) return false;
  } else {
    return fail(error, path + ".lastError", "is missing.");
  }
  return true;
}

Json write(const StatusMessage& value) {
  Json json = Json::object();
  json["type"] = "STATUS";
  json["capturing"] = Json(value.capturing);
  json["sharing"] = Json(value.sharing);
  json["protectionEnabled"] = Json(value.protectionEnabled);
  json["captureStrategy"] = Json(value.captureStrategy);
  json["blockedCount"] = Json(value.blockedCount);
  json["activeSourceCount"] = Json(value.activeSourceCount);
  json["lastError"] = Json(value.lastError);
  return json;
}

bool read(const Json& value, const std::string& path, StatsMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "captureStrategy")) {
    if (!readEnum(*field, path + ".captureStrategy", out.captureStrategy, {"SystemLoopback", "SingleProcessExclusion", "AllowedProcessMix", "Muted"}, error)) return false;
  } else {
    return fail(error, path + ".captureStrategy", "is missing.");
  }
  if (const Json* field = member(value, "sources")) {
    if (!readValue(*field, path + ".sources", out.sources, error)) return false;
  } else {
    return fail(error, path + ".sources", "is missing.");
  }
  if (const Json* field = member(value, "capturedFramesPerSecond")) {
    if (!readValue(*field, path + ".capturedFramesPerSecond", out.capturedFramesPerSecond, error)) return false;
  } else {
    return fail(error, path + ".capturedFramesPerSecond", "is missing.");
  }
  if (const Json* field = member(value, "sentFramesPerSecond")) {
    if (!readValue(*field, path + ".sentFramesPerSecond", out.sentFramesPerSecond, error)) return false;
  } else {
    return fail(error, path + ".sentFramesPerSecond", "is missing.");
  }
  if (const Json* field = member(value, "queueMs")) {
    if (!readValue(*field, path + ".queueMs", out.queueMs, error)) return false;
  } else {
    return fail(error, path + ".queueMs", "is missing.");
  }
  if (const Json* field = member(value, "underruns")) {
    if (!readValue(*field, path + ".underruns", out.underruns, error)) return false;
  } else {
    return fail(error, path + ".underruns", "is missing.");
  }
  if (const Json* field = member(value, "jitterDrops")) {
    if (!readValue(*field, path + ".jitterDrops", out.jitterDrops, error)) return false;
  } else {
    return fail(error, path + ".jitterDrops", "is missing.");
  }
  if (const Json* field = member(value, "transportDrops")) {
    if (!readValue(*field, path + ".transportDrops", out.transportDrops, error)) return false;
  } else {
    return fail(error, path + ".transportDrops", "is missing.");
  }
  if (const Json* field = member(value, "discontinuities")) {
    if (!readValue(*field, path + ".discontinuities", out.discontinuities, error)) return false;
  } else {
    return fail(error, path + ".discontinuities", "is missing.");
  }
  if (const Json* field = member(value, "timerResyncs")) {
    if (!readValue(*field, path + ".timerResyncs", out.timerResyncs, error)) return false;
  } else {
    return fail(error, path + ".timerResyncs", "is missing.");
  }
  if (const Json* field = member(value, "gateCloses")) {
    if (!readValue(*field, path + ".gateCloses", out.gateCloses, error)) return false;
  } else {
    return fail(error, path + ".gateCloses", "is missing.");
  }
  return true;
}

Json write(const StatsMessage& value) {
  Json json = Json::object();
  json["type"] = "STATS";
  json["captureStrategy"] = Json(value.captureStrategy);
  json["sources"] = Json(value.sources);
  json["capturedFramesPerSecond"] = Json(value.capturedFramesPerSecond);
  json["sentFramesPerSecond"] = Json(value.sentFramesPerSecond);
  json["queueMs"] = Json(value.queueMs);
  json["underruns"] = Json(value.underruns);
  json["jitterDrops"] = Json(value.jitterDrops);
  json["transportDrops"] = Json(value.transportDrops);
  json["discontinuities"] = Json(value.discontinuities);
  json["timerResyncs"] = Json(value.timerResyncs);
  json["gateCloses"] = Json(value.gateCloses);
  return json;
}

bool read(const Json& value, const std::string& path, ErrorMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  if (const Json* field = member(value, "code")) {
    if (!readValue(*field, path + ".code", out.code, 64, error)) return false;
  } else {
    return fail(error, path + ".code", "is missing.");
  }
  if (const Json* field = member(value, "message")) {
    if (!readValue(*field, path + ".message", out.message, 1024, error)) return false;
  } else {
    return fail(error, path + ".message", "is missing.");
  }
  return true;
}

Json write(const ErrorMessage& value) {
  Json json = Json::object();
  json["type"] = "ERROR";
  json["code"] = Json(value.code);
  json["message"] = Json(value.message);
  return json;
}

bool read(const Json& value, const std::string& path, [[maybe_unused]] PongMessage& out, std::string& error) {
  if (!value.is_object()) return fail(error, path, "must be an object.");
  return true;
}

Json write([[maybe_unused]] const PongMessage& value) {
  Json json = Json::object();
  json["type"] = "PONG";
  return json;
}

}

std::optional<ClientMessage> parseClientMessage(const std::string& json, std::string& error) {
  const Json root = Json::parse(json, nullptr, false);
  if (root.is_discarded() || !root.is_object()) {
    error = "Message is not a JSON object.";
    return std::nullopt;
  }
  const Json* type = member(root, "type");
  if (type == nullptr || !type->is_string()) {
    error = "Message type is missing.";
    return std::nullopt;
  }
  const std::string& name = type->get_ref<const std::string&>();
  if (name == "HELLO") {
    HelloMessage message;
    if (!read(root, "HELLO", message, error)) return std::nullopt;
    return message;
  }
  if (name == "GET_PROCESS_SNAPSHOT") {
    GetProcessSnapshotMessage message;
    if (!read(root, "GET_PROCESS_SNAPSHOT", message, error)) return std::nullopt;
    return message;
  }
  if (name == "GET_APP_ICONS") {
    GetAppIconsMessage message;
    if (!read(root, "GET_APP_ICONS", message, error)) return std::nullopt;
    return message;
  }
  if (name == "SET_LEVEL_METERS") {
    SetLevelMetersMessage message;
    if (!read(root, "SET_LEVEL_METERS", message, error)) return std::nullopt;
    return message;
  }
  if (name == "SET_AUDIO_POLICY") {
    SetAudioPolicyMessage message;
    if (!read(root, "SET_AUDIO_POLICY", message, error)) return std::nullopt;
    return message;
  }
  if (name == "START_CAPTURE") {
    StartCaptureMessage message;
    if (!read(root, "START_CAPTURE", message, error)) return std::nullopt;
    return message;
  }
  if (name == "STOP_CAPTURE") {
    StopCaptureMessage message;
    if (!read(root, "STOP_CAPTURE", message, error)) return std::nullopt;
    return message;
  }
  if (name == "GET_STATUS") {
    GetStatusMessage message;
    if (!read(root, "GET_STATUS", message, error)) return std::nullopt;
    return message;
  }
  if (name == "PING") {
    PingMessage message;
    if (!read(root, "PING", message, error)) return std::nullopt;
    return message;
  }
  error = "Unknown message type: " + name;
  return std::nullopt;
}

std::optional<HelperMessage> parseHelperMessage(const std::string& json, std::string& error) {
  const Json root = Json::parse(json, nullptr, false);
  if (root.is_discarded() || !root.is_object()) {
    error = "Message is not a JSON object.";
    return std::nullopt;
  }
  const Json* type = member(root, "type");
  if (type == nullptr || !type->is_string()) {
    error = "Message type is missing.";
    return std::nullopt;
  }
  const std::string& name = type->get_ref<const std::string&>();
  if (name == "HELLO_ACK") {
    HelloAckMessage message;
    if (!read(root, "HELLO_ACK", message, error)) return std::nullopt;
    return message;
  }
  if (name == "PROCESS_SNAPSHOT") {
    ProcessSnapshotMessage message;
    if (!read(root, "PROCESS_SNAPSHOT", message, error)) return std::nullopt;
    return message;
  }
  if (name == "PROCESS_DIFF") {
    ProcessDiffMessage message;
    if (!read(root, "PROCESS_DIFF", message, error)) return std::nullopt;
    return message;
  }
  if (name == "APP_ICONS") {
    AppIconsMessage message;
    if (!read(root, "APP_ICONS", message, error)) return std::nullopt;
    return message;
  }
  if (name == "AUDIO_LEVELS") {
    AudioLevelsMessage message;
    if (!read(root, "AUDIO_LEVELS", message, error)) return std::nullopt;
    return message;
  }
  if (name == "AUDIO_POLICY_APPLIED") {
    AudioPolicyAppliedMessage message;
    if (!read(root, "AUDIO_POLICY_APPLIED", message, error)) return std::nullopt;
    return message;
  }
  if (name == "AUDIO_FRAME") {
    AudioFrameMessage message;
    if (!read(root, "AUDIO_FRAME", message, error)) return std::nullopt;
    return message;
  }
  if (name == "CAPTURE_STARTED") {
    CaptureStartedMessage message;
    if (!read(root, "CAPTURE_STARTED", message, error)) return std::nullopt;
    return message;
  }
  if (name == "CAPTURE_STOPPED") {
    CaptureStoppedMessage message;
    if (!read(root, "CAPTURE_STOPPED", message, error)) return std::nullopt;
    return message;
  }
  if (name == "STATUS") {
    StatusMessage message;
    if (!read(root, "STATUS", message, error)) return std::nullopt;
    return message;
  }
  if (name == "STATS") {
    StatsMessage message;
    if (!read(root, "STATS", message, error)) return std::nullopt;
    return message;
  }
  if (name == "ERROR") {
    ErrorMessage message;
    if (!read(root, "ERROR", message, error)) return std::nullopt;
    return message;
  }
  if (name == "PONG") {
    PongMessage message;
    if (!read(root, "PONG", message, error)) return std::nullopt;
    return message;
  }
  error = "Unknown message type: " + name;
  return std::nullopt;
}

std::string toJson(const HelloMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const GetProcessSnapshotMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const GetAppIconsMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const SetLevelMetersMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const SetAudioPolicyMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const StartCaptureMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const StopCaptureMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const GetStatusMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const PingMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const HelloAckMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const ProcessSnapshotMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const ProcessDiffMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const AppIconsMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const AudioLevelsMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const AudioPolicyAppliedMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const AudioFrameMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const CaptureStartedMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const CaptureStoppedMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const StatusMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const StatsMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const ErrorMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

std::string toJson(const PongMessage& message) {
  return write(message).dump(-1, ' ', false, Json::error_handler_t::replace);
}

}
// clang-format on
