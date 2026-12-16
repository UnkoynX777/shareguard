export function shouldReplaceAudio(audioTrackCount: number, displaySurface: string | undefined): boolean {
  return audioTrackCount > 0 && displaySurface !== "browser";
}
