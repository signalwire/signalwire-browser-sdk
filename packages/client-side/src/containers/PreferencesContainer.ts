import { DependencyContainer } from './DependencyContainer';
import { InvalidParams } from '../core';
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

import type { MediaOptions } from '../controllers/RTCPeerConnectionController';

export interface Preferences {
  connectionTimeout: number;
  reconnectDelayMin: number;
  reconnectDelayMax: number;
  relayHost: string;
  receiveVideo: boolean;
  receiveAudio: boolean;
  preferredAudioInput?: MediaDeviceInfo | null;
  preferredAudioOutput?: MediaDeviceInfo | null;
  preferredVideoInput?: MediaDeviceInfo | null;
  inputAudioConstraints?: MediaTrackConstraints;
  inputVideoConstraints?: MediaTrackConstraints;
  disableUdpIceServers?: boolean;
  relayOnly?: boolean;
  iceCandidateTimeout?: number;
  iceGatheringTimeout?: number;
}
export class PreferencesContainer {
  static get instance(): PreferencesContainer {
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
    skipRegister: false
  };
  relayHost?: string;
  receiveVideo = true;
  receiveAudio = true;
  preferredAudioInput: MediaDeviceInfo | null = null;
  preferredAudioOutput: MediaDeviceInfo | null = null;
  preferredVideoInput: MediaDeviceInfo | null = null;
  inviteSubscribeScreenshare: string[] = ['video.room.screenshare'];
  inviteSubscribeAdditionalDevice: string[] = [
    // TODO: verify what to subscribe to for additional devices
  ];
  inviteSubscribeMainDevice: string[] = [
    // TODO: verify which of these are needed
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
  private _subscriberFromAddressId?: string;

  private constructor() {
    // Private constructor to enforce singleton pattern
  }

  public get subscriberFromAddressId(): string {
    const { subscriber } = DependencyContainer.instance;
    const subscriberAddressId = subscriber.addresses[0];
    return this._subscriberFromAddressId ?? subscriberAddressId.id;
  }
  public set subscriberFromAddressId(value: string) {
    const { subscriber } = DependencyContainer.instance;
    const validAddressesId = subscriber.addresses.map((address) => address.id);
    if (!validAddressesId.includes(value)) {
      throw new InvalidParams('Invalid subscriber address ID');
    }
    this._subscriberFromAddressId = value;
  }

  private get preferredAudioInputConstraints(): MediaTrackConstraints | undefined {
    return DependencyContainer.instance.deviceController.deviceInfoToConstraints(
      this.preferredAudioInput
    );
  }

  public get preferredMediaOptions(): MediaOptions {
    return {
      receiveVideo: this.receiveVideo,
      receiveAudio: this.receiveAudio,
      inputAudioDeviceConstraints: this.inputAudioDeviceConstraints,
      inputVideoDeviceConstraints: this.inputVideoDeviceConstraints
    };
  }

  get authorizationStateKey(): string {
    const { subscriberId } = DependencyContainer.instance;
    return `sw:${subscriberId}:as`;
  }

  get protocolKey(): string {
    const { subscriberId } = DependencyContainer.instance;
    return `sw:${subscriberId}:pt`;
  }

  get attachedCallsKey(): string {
    const { subscriberId } = DependencyContainer.instance;
    return `sw:${subscriberId}:att`;
  }

  get inputAudioDeviceConstraints(): MediaTrackConstraints | undefined {
    return {
      ...this.preferredAudioInputConstraints,
      ...this._inputAudioDeviceConstraints
    };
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

export class ClientPreferences implements Preferences {
  public get connectionTimeout(): number {
    return PreferencesContainer.instance.connectionTimeout;
  }
  public set connectionTimeout(seconds: number) {
    PreferencesContainer.instance.connectionTimeout = fromSecToMs(seconds);
  }

  public get reconnectCallsTimeout(): number {
    return fromMsToSec(PreferencesContainer.instance.reconnectCallsTimeout);
  }

  public set reconnectCallsTimeout(seconds: number) {
    PreferencesContainer.instance.reconnectCallsTimeout = fromSecToMs(seconds);
  }

  public get reconnectDelayMin(): number {
    return fromMsToSec(PreferencesContainer.instance.reconnectDelayMin);
  }
  public set reconnectDelayMin(seconds: number) {
    PreferencesContainer.instance.reconnectDelayMin = fromSecToMs(seconds);
  }

  public get reconnectDelayMax(): number {
    return fromMsToSec(PreferencesContainer.instance.reconnectDelayMax);
  }
  public set reconnectDelayMax(seconds: number) {
    PreferencesContainer.instance.reconnectDelayMax = fromSecToMs(seconds);
  }

  public get relayHost(): string {
    return PreferencesContainer.instance.relayHost ?? '';
  }

  public set relayHost(value: string) {
    PreferencesContainer.instance.relayHost = value;
  }

  public get receiveVideo(): boolean {
    return PreferencesContainer.instance.receiveVideo;
  }

  public set receiveVideo(value: boolean) {
    PreferencesContainer.instance.receiveVideo = value;
  }

  public get receiveAudio(): boolean {
    return PreferencesContainer.instance.receiveAudio;
  }

  public set receiveAudio(value: boolean) {
    PreferencesContainer.instance.receiveAudio = value;
  }

  public get preferredAudioInput(): MediaDeviceInfo | null {
    return PreferencesContainer.instance.preferredAudioInput;
  }

  public set preferredAudioInput(value: MediaDeviceInfo | null) {
    PreferencesContainer.instance.preferredAudioInput = value;
  }

  public get preferredAudioOutput(): MediaDeviceInfo | null {
    return PreferencesContainer.instance.preferredAudioOutput;
  }

  public set preferredAudioOutput(value: MediaDeviceInfo | null) {
    PreferencesContainer.instance.preferredAudioOutput = value;
  }

  public get preferredVideoInput(): MediaDeviceInfo | null {
    return PreferencesContainer.instance.preferredVideoInput;
  }

  public set preferredVideoInput(value: MediaDeviceInfo | null) {
    PreferencesContainer.instance.preferredVideoInput = value;
  }

  public get inputAudioConstraints(): MediaTrackConstraints | undefined {
    return PreferencesContainer.instance.inputAudioDeviceConstraints;
  }

  public set inputAudioConstraints(value: MediaTrackConstraints | undefined) {
    PreferencesContainer.instance.inputAudioDeviceConstraints = value;
  }

  public get inputVideoConstraints(): MediaTrackConstraints | undefined {
    return PreferencesContainer.instance.inputVideoDeviceConstraints;
  }

  public set inputVideoConstraints(value: MediaTrackConstraints | undefined) {
    PreferencesContainer.instance.inputVideoDeviceConstraints = value;
  }

  public get deviceDebounceTime(): number {
    return fromMsToSec(PreferencesContainer.instance.deviceDebounceTime);
  }

  public set deviceDebounceTime(seconds: number) {
    PreferencesContainer.instance.deviceDebounceTime = fromSecToMs(seconds);
  }

  public get devicePollingInterval(): number {
    return fromMsToSec(PreferencesContainer.instance.devicePollingInterval);
  }

  public set devicePollingInterval(seconds: number) {
    PreferencesContainer.instance.devicePollingInterval = fromSecToMs(seconds);
  }

  public get disableUdpIceServers(): boolean {
    return PreferencesContainer.instance.disableUdpIceServers;
  }

  public set disableUdpIceServers(value: boolean) {
    PreferencesContainer.instance.disableUdpIceServers = value;
  }

  public get relayOnly(): boolean {
    return PreferencesContainer.instance.relayOnly;
  }

  public set relayOnly(value: boolean) {
    PreferencesContainer.instance.relayOnly = value;
  }

  public get iceCandidateTimeout(): number {
    return fromMsToSec(PreferencesContainer.instance.iceCandidateTimeout);
  }

  public set iceCandidateTimeout(seconds: number) {
    PreferencesContainer.instance.iceCandidateTimeout = fromSecToMs(seconds);
  }

  public get iceGatheringTimeout(): number {
    return fromMsToSec(PreferencesContainer.instance.iceGatheringTimeout);
  }

  public set iceGatheringTimeout(seconds: number) {
    PreferencesContainer.instance.iceGatheringTimeout = fromSecToMs(seconds);
  }
}
