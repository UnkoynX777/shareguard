export const HOST_NAME = "com.shareguard.native";
export const PAGE_CHANNEL = "shareguard";
export const SAMPLE_RATE = 48000;
export const PLAYBACK_OPTIONS = {
  capacityFrames: 19200,
  targetFrames: 7680,
  trimAboveFrames: 13440,
  maxRateDeviation: 0.001,
} as const;
export const FAILURE_MESSAGE =
  "ShareGuard could not protect this share, so shared audio was removed. Playback on this computer was not changed.";
export const UNSUPPORTED_BROWSER_MESSAGE =
  "This Firefox version is not supported by ShareGuard. Update Firefox to continue.";
export const NATIVE_NOT_INSTALLED_MESSAGE = "Native helper not installed. Install ShareGuard for Windows to continue.";
export const HELPER_OUTDATED_MESSAGE =
  "The ShareGuard native helper is older than this extension. Install the latest ShareGuard for Windows.";
export const PROTOCOL_UNSUPPORTED_MESSAGE =
  "The ShareGuard extension and native helper do not share a protocol version. Update the older one.";
export const POLICY_UNCONFIRMED_MESSAGE =
  "The native helper did not confirm the new rules. They are saved and will be applied when it reconnects.";
