export type RTCPeerConnectionType = 'offer' | 'answer';
export type RTCPeerConnectionPropose = 'main' | 'screenshare' | 'additional-device';
export type CallConnectStates = 'connecting' | 'connected';
export type SignalingCallStates = 'created' | 'ringing' | 'answered' | 'ending' | 'ended';
export type CallDirection = 'inbound' | 'outbound';
export type CallPlayState = 'playing' | 'paused' | 'finished';

interface CallDeviceCommonParams {
  headers?: unknown[];
}

export interface CallDeviceWebRTCOrSIPParams extends CallDeviceCommonParams {
  from: string;
  to: string;
}

export interface CallDevicePhoneParams extends CallDeviceCommonParams {
  from_number: string;
  to_number: string;
}

export interface CallDeviceWebRTCOrSIP {
  type: 'webrtc' | 'sip';
  params: CallDeviceWebRTCOrSIPParams;
}

export interface CallDevicePhone {
  type: 'phone';
  params: CallDevicePhoneParams;
}

export type CallDevice = CallDeviceWebRTCOrSIP | CallDevicePhone;

export type Capability =
  // Self
  | 'self'
  | 'self.mute'
  | 'self.mute.audio'
  | 'self.mute.audio.on'
  | 'self.mute.audio.off'
  | 'self.mute.video'
  | 'self.mute.video.on'
  | 'self.mute.video.off'
  | 'self.deaf'
  | 'self.deaf.on'
  | 'self.deaf.off'
  | 'self.microphone'
  | 'self.microphone.volume.set'
  | 'self.microphone.sensitivity.set'
  | 'self.speaker'
  | 'self.speaker.volume.set'
  | 'self.position.set'
  | 'self.meta'
  | 'self.audioflags.set'

  // Member
  | 'member'
  | 'member.mute'
  | 'member.mute.audio'
  | 'member.mute.audio.on'
  | 'member.mute.audio.off'
  | 'member.mute.video'
  | 'member.mute.video.on'
  | 'member.mute.video.off'
  | 'member.deaf'
  | 'member.deaf.on'
  | 'member.deaf.off'
  | 'member.microphone'
  | 'member.microphone.volume.set'
  | 'member.microphone.sensitivity.set'
  | 'member.speaker'
  | 'member.speaker.volume.set'
  | 'member.position.set'
  | 'member.meta'
  | 'member.audioflags.set'

  // Layout
  | 'layout'
  | 'layout.set'

  // Digit
  | 'digit'
  | 'digit.send'

  // Vmuted
  | 'vmuted'
  | 'vmuted.hide'
  | 'vmuted.hide.on'
  | 'vmuted.hide.off'

  // Lock
  | 'lock'
  | 'lock.on'
  | 'lock.off'

  // Device & Screenshare
  | 'device'
  | 'screenshare'

  // End
  | 'end';

export type VideoPosition =
  | 'auto'
  | `reserved-${number}`
  | `standard-${number}`
  | 'off-canvas'
  | 'playback'
  | 'full-screen';
