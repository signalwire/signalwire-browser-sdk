/** WebRTC transceiver direction for a single media kind. */
export type MediaDirection = RTCRtpTransceiverDirection;

/** Audio and video send/receive directions for a call. */
export interface MediaDirections {
  audio: MediaDirection;
  video: MediaDirection;
}

/** Options controlling which media tracks to send and receive. */
export interface MediaOptions {
  /** Enable audio input. */
  audio?: boolean;
  /** Enable video input. */
  video?: boolean;
  /** Custom constraints for the audio input track. */
  inputAudioDeviceConstraints?: MediaTrackConstraints;
  /** Custom constraints for the video input track. */
  inputVideoDeviceConstraints?: MediaTrackConstraints;
  /** Pre-existing audio stream to use instead of `getUserMedia`. */
  inputAudioStream?: MediaStream;
  /** Pre-existing video stream to use instead of `getUserMedia`. */
  inputVideoStream?: MediaStream;
  /** Whether to receive remote audio. */
  receiveAudio?: boolean;
  /** Whether to receive remote video. */
  receiveVideo?: boolean;
}
