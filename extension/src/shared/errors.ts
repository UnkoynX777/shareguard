import { t } from "./i18n";

export function helperErrorText(code: string, message: string): string {
  switch (code) {
    case "UNSUPPORTED_WINDOWS":
      return t("errorUnsupportedWindows");
    case "NO_AUDIO_DEVICE":
      return t("errorNoAudioDevice");
    case "AUDIO_INITIALIZATION_FAILED":
    case "PROCESS_CAPTURE_FAILED":
      return t("errorCaptureFailed");
    case "CAPTURE_STOPPED_UNEXPECTEDLY":
    case "CAPTURE_UNEXPECTED_TERMINATION":
      return t("errorCaptureStopped");
    case "PROTOCOL_VERSION_MISMATCH":
      return t("errorHelperOutdated");
    case "PROTOCOL_UNSUPPORTED":
      return t("errorProtocolUnsupported");
    default:
      return message || t("errorShareUnprotected");
  }
}
