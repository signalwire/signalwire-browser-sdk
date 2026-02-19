import {
  DEFAULT_CONNECTION_TIMEOUT_MS,
  DEFAULT_DEVICE_DEBOUNCE_TIME_MS,
  DEFAULT_DEVICE_POLLING_INTERVAL_MS,
  DEFAULT_ICE_CANDIDATE_TIMEOUT_MS,
  DEFAULT_ICE_GATHERING_TIMEOUT_MS,
  DEFAULT_RECONNECT_CALLS_TIMEOUT_MS,
  DEFAULT_RECONNECT_DELAY_MAX_MS,
  DEFAULT_RECONNECT_DELAY_MIN_MS
} from '../core/constants';
import { fromMsToSec, fromSecToMs } from '../utils/time';

import type { MediaOptions } from '../core/types/media.types';

export interface Preferences {
  connectionTimeout: number;
  reconnectDelayMin: number;
  reconnectDelayMax: number;
  reconnectCallsTimeout: number;
  relayHost?: string;
  receiveVideo: boolean;
  receiveAudio: boolean;
  preferredAudioInput: MediaDeviceInfo | null;
  preferredAudioOutput: MediaDeviceInfo | null;
  preferredVideoInput: MediaDeviceInfo | null;
  inputAudioDeviceConstraints: MediaTrackConstraints | undefined;
  inputVideoDeviceConstraints: MediaTrackConstraints | undefined;
  disableUdpIceServers: boolean;
  relayOnly: boolean;
  iceCandidateTimeout: number;
  iceGatheringTimeout: number;
  deviceDebounceTime: number;
  devicePollingInterval: number;
  iceServers?: RTCIceServer[];
  enableDeviceMonitoring: boolean;
  defaultSubscriberClientOptions: {
    skipConnection: boolean;
    skipRegister: boolean;
    reconnectAttachedCalls: boolean;
  };
  inviteSubscribeScreenshare: string[];
  inviteSubscribeAdditionalDevice: string[];
  inviteSubscribeMainDevice: string[];
  userVariables: Record<string, unknown>;
  readonly preferredMediaOptions: MediaOptions;
}
export class PreferencesContainer implements Preferences {
  static get instance(): Preferences {
    this._instance ??= new PreferencesContainer();
    return this._instance;
  }

  deviceDebounceTime = DEFAULT_DEVICE_DEBOUNCE_TIME_MS;
  devicePollingInterval = DEFAULT_DEVICE_POLLING_INTERVAL_MS;

  reconnectCallsTimeout = DEFAULT_RECONNECT_CALLS_TIMEOUT_MS;
  // 5 minutes
  iceServers?: RTCIceServer[];
  connectionTimeout = DEFAULT_CONNECTION_TIMEOUT_MS;
  reconnectDelayMin = DEFAULT_RECONNECT_DELAY_MIN_MS;
  reconnectDelayMax = DEFAULT_RECONNECT_DELAY_MAX_MS;
  disableUdpIceServers = false;
  relayOnly = false;
  iceCandidateTimeout = DEFAULT_ICE_CANDIDATE_TIMEOUT_MS;
  iceGatheringTimeout = DEFAULT_ICE_GATHERING_TIMEOUT_MS;
  defaultSubscriberClientOptions = {
    skipConnection: false,
    skipRegister: false,
    reconnectAttachedCalls: false
  };
  relayHost?: string;
  receiveVideo = true;
  receiveAudio = true;
  preferredAudioInput: MediaDeviceInfo | null = null;
  preferredAudioOutput: MediaDeviceInfo | null = null;
  preferredVideoInput: MediaDeviceInfo | null = null;
  inviteSubscribeScreenshare: string[] = ['video.room.screenshare'];
  inviteSubscribeAdditionalDevice: string[] = [
    // FIXME verify what to subscribe to for additional devices
  ];
  inviteSubscribeMainDevice: string[] = [
    'track',
    'destroy',
    'member.updated.videoMuted',
    'layout.changed',
    'room.subscribed',
    'member.updated.audioMuted',
    'media.connected',
    'room.updated',
    'call.joined'
  ];
  userVariables = {};
  enableDeviceMonitoring = true;

  private _inputAudioDeviceConstraints?: MediaTrackConstraints;
  private _inputVideoDeviceConstraints?: MediaTrackConstraints;
  private static _instance?: PreferencesContainer;

  private constructor() {
    // Private constructor to enforce singleton pattern
  }

  public get preferredMediaOptions(): MediaOptions {
    return {
      receiveVideo: this.receiveVideo,
      receiveAudio: this.receiveAudio,
      inputAudioDeviceConstraints: this.inputAudioDeviceConstraints,
      inputVideoDeviceConstraints: this.inputVideoDeviceConstraints
    };
  }

  get inputAudioDeviceConstraints(): MediaTrackConstraints | undefined {
    return this._inputAudioDeviceConstraints;
  }

  set inputAudioDeviceConstraints(value: MediaTrackConstraints | undefined) {
    this._inputAudioDeviceConstraints = value;
  }

  get inputVideoDeviceConstraints(): MediaTrackConstraints | undefined {
    return this._inputVideoDeviceConstraints;
  }

  set inputVideoDeviceConstraints(value: MediaTrackConstraints | undefined) {
    this._inputVideoDeviceConstraints = value;
  }
}

/**
 * Public preferences API for configuring SDK behavior.
 *
 * Exposed as {@link SubscriberClient.preferences}. All timeout values
 * are in seconds when accessed through this class.
 */
export class ClientPreferences {
  /** WebSocket connection timeout in seconds. */
  public get connectionTimeout(): number {
    return PreferencesContainer.instance.connectionTimeout;
  }
  public set connectionTimeout(seconds: number) {
    PreferencesContainer.instance.connectionTimeout = fromSecToMs(seconds);
  }

  /** Timeout for reconnecting to previously attached calls, in seconds. */
  public get reconnectCallsTimeout(): number {
    return fromMsToSec(PreferencesContainer.instance.reconnectCallsTimeout);
  }

  public set reconnectCallsTimeout(seconds: number) {
    PreferencesContainer.instance.reconnectCallsTimeout = fromSecToMs(seconds);
  }

  /** Minimum reconnection backoff delay in seconds. */
  public get reconnectDelayMin(): number {
    return fromMsToSec(PreferencesContainer.instance.reconnectDelayMin);
  }
  public set reconnectDelayMin(seconds: number) {
    PreferencesContainer.instance.reconnectDelayMin = fromSecToMs(seconds);
  }

  /** Maximum reconnection backoff delay in seconds. */
  public get reconnectDelayMax(): number {
    return fromMsToSec(PreferencesContainer.instance.reconnectDelayMax);
  }
  public set reconnectDelayMax(seconds: number) {
    PreferencesContainer.instance.reconnectDelayMax = fromSecToMs(seconds);
  }

  /** Custom relay host URL. Empty string uses the default. */
  public get relayHost(): string {
    return PreferencesContainer.instance.relayHost ?? '';
  }

  public set relayHost(value: string) {
    PreferencesContainer.instance.relayHost = value;
  }

  /** Whether to receive remote video by default. */
  public get receiveVideo(): boolean {
    return PreferencesContainer.instance.receiveVideo;
  }

  public set receiveVideo(value: boolean) {
    PreferencesContainer.instance.receiveVideo = value;
  }

  /** Whether to receive remote audio by default. */
  public get receiveAudio(): boolean {
    return PreferencesContainer.instance.receiveAudio;
  }

  public set receiveAudio(value: boolean) {
    PreferencesContainer.instance.receiveAudio = value;
  }

  /** Preferred audio input device for new calls. */
  public get preferredAudioInput(): MediaDeviceInfo | null {
    return PreferencesContainer.instance.preferredAudioInput;
  }

  public set preferredAudioInput(value: MediaDeviceInfo | null) {
    PreferencesContainer.instance.preferredAudioInput = value;
  }

  /** Preferred audio output device for new calls. */
  public get preferredAudioOutput(): MediaDeviceInfo | null {
    return PreferencesContainer.instance.preferredAudioOutput;
  }

  public set preferredAudioOutput(value: MediaDeviceInfo | null) {
    PreferencesContainer.instance.preferredAudioOutput = value;
  }

  /** Preferred video input device for new calls. */
  public get preferredVideoInput(): MediaDeviceInfo | null {
    return PreferencesContainer.instance.preferredVideoInput;
  }

  public set preferredVideoInput(value: MediaDeviceInfo | null) {
    PreferencesContainer.instance.preferredVideoInput = value;
  }

  /** Default audio input track constraints. */
  public get inputAudioConstraints(): MediaTrackConstraints | undefined {
    return PreferencesContainer.instance.inputAudioDeviceConstraints;
  }

  public set inputAudioConstraints(value: MediaTrackConstraints | undefined) {
    PreferencesContainer.instance.inputAudioDeviceConstraints = value;
  }

  /** Default video input track constraints. */
  public get inputVideoConstraints(): MediaTrackConstraints | undefined {
    return PreferencesContainer.instance.inputVideoDeviceConstraints;
  }

  public set inputVideoConstraints(value: MediaTrackConstraints | undefined) {
    PreferencesContainer.instance.inputVideoDeviceConstraints = value;
  }

  /** Debounce time for device change events, in seconds. */
  public get deviceDebounceTime(): number {
    return fromMsToSec(PreferencesContainer.instance.deviceDebounceTime);
  }

  public set deviceDebounceTime(seconds: number) {
    PreferencesContainer.instance.deviceDebounceTime = fromSecToMs(seconds);
  }

  /** Polling interval for device enumeration, in seconds. */
  public get devicePollingInterval(): number {
    return fromMsToSec(PreferencesContainer.instance.devicePollingInterval);
  }

  public set devicePollingInterval(seconds: number) {
    PreferencesContainer.instance.devicePollingInterval = fromSecToMs(seconds);
  }

  /** Whether to filter out UDP-based ICE servers. */
  public get disableUdpIceServers(): boolean {
    return PreferencesContainer.instance.disableUdpIceServers;
  }

  public set disableUdpIceServers(value: boolean) {
    PreferencesContainer.instance.disableUdpIceServers = value;
  }

  /** Whether to force TURN relay-only ICE candidates. */
  public get relayOnly(): boolean {
    return PreferencesContainer.instance.relayOnly;
  }

  public set relayOnly(value: boolean) {
    PreferencesContainer.instance.relayOnly = value;
  }

  /** Timeout for individual ICE candidate gathering, in seconds. */
  public get iceCandidateTimeout(): number {
    return fromMsToSec(PreferencesContainer.instance.iceCandidateTimeout);
  }

  public set iceCandidateTimeout(seconds: number) {
    PreferencesContainer.instance.iceCandidateTimeout = fromSecToMs(seconds);
  }

  /** Timeout for the entire ICE gathering phase, in seconds. */
  public get iceGatheringTimeout(): number {
    return fromMsToSec(PreferencesContainer.instance.iceGatheringTimeout);
  }

  public set iceGatheringTimeout(seconds: number) {
    PreferencesContainer.instance.iceGatheringTimeout = fromSecToMs(seconds);
  }
}
