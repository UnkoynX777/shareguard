export function shouldReplaceAudio(
  protectionEnabled: boolean,
  audioTrackCount: number,
  displaySurface: string | undefined,
): boolean {
  return protectionEnabled && audioTrackCount > 0 && displaySurface !== "browser";
}
