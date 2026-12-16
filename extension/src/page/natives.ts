/* eslint-disable @typescript-eslint/unbound-method -- native methods are captured before page scripts run and always called through Reflect.apply */
const apply = Reflect.apply;
const promiseThen = Promise.prototype.then;
const portPostMessage = MessagePort.prototype.postMessage;
const getAudioTracks = MediaStream.prototype.getAudioTracks;
const getVideoTracks = MediaStream.prototype.getVideoTracks;
const addTrack = MediaStream.prototype.addTrack;
const removeTrack = MediaStream.prototype.removeTrack;
const trackStop = MediaStreamTrack.prototype.stop;
const trackClone = MediaStreamTrack.prototype.clone;
const trackSettings = MediaStreamTrack.prototype.getSettings;
const trackAddEventListener = EventTarget.prototype.addEventListener;
const readyState = Object.getOwnPropertyDescriptor(MediaStreamTrack.prototype, "readyState")?.get;

export const natives = {
  apply,
  trackStop,
  trackClone,
  then<T, R>(
    promise: Promise<T>,
    fulfilled: (value: T) => R | PromiseLike<R>,
    rejected: (error: unknown) => R,
  ): Promise<R> {
    const then: (this: Promise<T>, onFulfilled: typeof fulfilled, onRejected: typeof rejected) => Promise<R> =
      promiseThen;
    return apply(then, promise, [fulfilled, rejected]);
  },
  post(port: MessagePort, message: unknown): void {
    apply(portPostMessage, port, [message]);
  },
  audioTracks(stream: MediaStream): MediaStreamTrack[] {
    return apply(getAudioTracks, stream, []);
  },
  videoTracks(stream: MediaStream): MediaStreamTrack[] {
    return apply(getVideoTracks, stream, []);
  },
  addTrack(stream: MediaStream, track: MediaStreamTrack): void {
    apply(addTrack, stream, [track]);
  },
  removeTrack(stream: MediaStream, track: MediaStreamTrack): void {
    apply(removeTrack, stream, [track]);
  },
  stop(track: MediaStreamTrack): void {
    apply(trackStop, track, []);
  },
  settings(track: MediaStreamTrack): MediaTrackSettings {
    return apply(trackSettings, track, []);
  },
  onEnded(track: MediaStreamTrack, listener: () => void): void {
    apply(trackAddEventListener, track, ["ended", listener]);
  },
  isLive(track: MediaStreamTrack): boolean {
    return (readyState ? apply(readyState, track, []) : track.readyState) === "live";
  },
};
