import { DependencyContainer } from './DependencyContainer';
import { InvalidParams } from '../core';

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
}
export class PreferencesContainer {
  static get instance(): PreferencesContainer {
    this._instance ??= new PreferencesContainer();
    return this._instance;
  }

  deviceDebounceTime = 1500;
  devicePollingInterval = 3000;

  reconnectCallsTimeout = 5 * 60 * 1000;
  // 5 minutes
  iceServers?: RTCIceServer[];
  connectionTimeout = 1000;
  reconnectDelayMin = 100;
  reconnectDelayMax = 3000;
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
  public set connectionTimeout(value: number) {
    PreferencesContainer.instance.connectionTimeout = value;
  }

  public get reconnectCallsTimeout(): number {
    return PreferencesContainer.instance.reconnectCallsTimeout;
  }

  public set reconnectCallsTimeout(value: number) {
    PreferencesContainer.instance.reconnectCallsTimeout = value;
  }

  public get reconnectDelayMin(): number {
    return PreferencesContainer.instance.reconnectDelayMin;
  }
  public set reconnectDelayMin(value: number) {
    PreferencesContainer.instance.reconnectDelayMin = value;
  }

  public get reconnectDelayMax(): number {
    return PreferencesContainer.instance.reconnectDelayMax;
  }
  public set reconnectDelayMax(value: number) {
    PreferencesContainer.instance.reconnectDelayMax = value;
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
}
