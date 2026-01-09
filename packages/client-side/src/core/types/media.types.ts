export type MediaDirection = RTCRtpTransceiverDirection;

export interface MediaDirections {
  audio: MediaDirection;
  video: MediaDirection;
}

export interface MediaOptions {
  audio?: boolean;
  video?: boolean;
  inputAudioDeviceConstraints?: MediaTrackConstraints;
  inputVideoDeviceConstraints?: MediaTrackConstraints;
  inputAudioStream?: MediaStream;
  inputVideoStream?: MediaStream;
  receiveAudio?: boolean;
  receiveVideo?: boolean;
}
