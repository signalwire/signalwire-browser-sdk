import { distinctUntilChanged, map } from 'rxjs/operators';

import { Destroyable } from '../../behaviors/Destroyable';
import { PreferencesContainer } from '../../containers/PreferencesContainer';
import { filterNull } from '../../operators/filterNull';
import { getLogger } from '../../utils/logger';
import { SelfCapabilities } from '../capabilities';
import { UnimplementedError } from '../errors';
import { toggleDeafMethod, toggleHandraiseMethod } from '../RPCMessages/utils';

import type { CallParticipant, CallSelfParticipant } from './types/call.types';
import type { SelectDeviceOptions } from './types/participant.types';
import type { DeviceController } from '../../interfaces/DeviceController';
import type { VertoManager } from '../../interfaces/VertoManager';
import type { ScreenShareStatus } from '../../managers/types/verto-manager.types';
import type { JSONRPCResponse } from '../RPCMessages/types/base';
import type { Member, LayoutLayer } from '../RPCMessages/types/common';
import type { VideoPosition } from '../types/call.types';
import type { MediaOptions } from '../types/media.types';
import type { Observable } from 'rxjs';

const logger = getLogger();

/**
 * Callback type for executing call methods
 * Injected to avoid circular dependency with Call class
 */
export type ExecuteMethod = <T extends JSONRPCResponse = JSONRPCResponse>(
  target: string,
  method: string,
  args: Record<string, unknown>
) => Promise<T>;

type ParticipantState = Member & { position: LayoutLayer };

const initialState: Partial<ParticipantState> = {};

/**
 * Represents a participant in a call.
 *
 * Provides observable state (audio/video mute, hand raise, volume, etc.)
 * and control methods for the participant. See {@link SelfParticipant} for
 * the local participant with additional device control.
 */
export class Participant extends Destroyable implements CallParticipant {
  /** Unique member ID of this participant. */
  public readonly id!: string;
  private _state$ = this.createBehaviorSubject<Partial<ParticipantState>>(initialState);
  constructor(
    id: string,
    protected executeMethod: ExecuteMethod,
    protected deviceController: DeviceController
  ) {
    super();
    this.id = id;
  }
  /** @internal */
  public upnext(data: Partial<ParticipantState>): void {
    this._state$.next({ ...this._state$.value, ...data });
  }

  /** Observable of the participant's display name. */
  public get name$(): Observable<string> {
    return this._state$.pipe(
      map((state) => state.name),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable of the participant type (e.g. `'member'`, `'screen'`). */
  public get type$(): Observable<string> {
    return this._state$.pipe(
      map((state) => state.type),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether the participant has raised their hand. */
  public get handraised$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.handraised),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether the participant is visible in the layout. */
  public get visible$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.visible),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether the participant's audio is muted. */
  public get audioMuted$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.audio_muted),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether the participant's video is muted. */
  public get videoMuted$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.video_muted),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether the participant is deafened. */
  public get deaf$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.deaf),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable of the participant's microphone input volume. */
  public get inputVolume$(): Observable<number> {
    return this._state$.pipe(
      map((state) => state.input_volume),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable of the participant's speaker output volume. */
  public get outputVolume$(): Observable<number> {
    return this._state$.pipe(
      map((state) => state.output_volume),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable of the microphone input sensitivity level. */
  public get inputSensitivity$(): Observable<number> {
    return this._state$.pipe(
      map((state) => state.input_sensitivity),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether echo cancellation is enabled. */
  public get echoCancellation$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.echo_cancellation),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether auto-gain control is enabled. */
  public get autoGain$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.auto_gain),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether noise suppression is enabled. */
  public get noiseSuppression$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.noise_suppression),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether low-bitrate mode is active. */
  public get lowbitrate$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.lowbitrate),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether noise reduction is active. */
  public get denoise$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.denoise),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable of custom metadata for this participant. */
  public get meta$(): Observable<Record<string, unknown>> {
    return this._state$.pipe(
      map((state) => state.meta),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable of the participant's subscriber ID. */
  public get subscriberId$(): Observable<string> {
    return this._state$.pipe(
      map((state) => state.subscriber_id),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable of the participant's address ID. */
  public get addressId$(): Observable<string> {
    return this._state$.pipe(
      map((state) => state.address_id),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable of the server node ID for this participant. */
  public get nodeId$(): Observable<string> {
    return this._state$.pipe(
      map((state) => state.node_id),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Observable indicating whether the participant is currently speaking. */
  public get isTalking$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.talking),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Whether the participant is currently speaking. */
  public get isTalking(): boolean {
    return this._state$.value.talking ?? false;
  }

  /** Observable of the participant's layout position. */
  public get position$(): Observable<LayoutLayer | undefined> {
    return this._state$.pipe(
      map((state) => state.position),
      distinctUntilChanged(),
      filterNull()
    );
  }

  /** Current layout position. */
  public get position(): LayoutLayer | undefined {
    return this._state$.value.position;
  }

  /** Whether the participant is an audience member (view-only). */
  public get isAudience(): boolean {
    return this._state$.value.isAudience ?? false;
  }

  /** Display name of this participant. */
  public get name(): string | undefined {
    return this._state$.value.name;
  }

  /** Participant type (e.g. `'member'`, `'screen'`). */
  public get type(): string | undefined {
    return this._state$.value.type;
  }

  public get handraised(): boolean {
    return this._state$.value.handraised ?? false;
  }

  public get visible(): boolean {
    return this._state$.value.visible ?? false;
  }

  public get audioMuted(): boolean {
    return this._state$.value.audio_muted ?? false;
  }

  public get videoMuted(): boolean {
    return this._state$.value.video_muted ?? false;
  }

  public get deaf(): boolean {
    return this._state$.value.deaf ?? false;
  }

  public get inputVolume(): number | undefined {
    return this._state$.value.input_volume;
  }

  public get outputVolume(): number | undefined {
    return this._state$.value.output_volume;
  }

  public get inputSensitivity(): number | undefined {
    return this._state$.value.input_sensitivity;
  }

  public get echoCancellation(): boolean {
    return this._state$.value.echo_cancellation ?? false;
  }

  public get autoGain(): boolean {
    return this._state$.value.auto_gain ?? false;
  }

  public get noiseSuppression(): boolean {
    return this._state$.value.noise_suppression ?? false;
  }

  public get lowbitrate(): boolean {
    return this._state$.value.lowbitrate ?? false;
  }

  public get denoise(): boolean {
    return this._state$.value.denoise ?? false;
  }

  public get meta(): Record<string, unknown> | undefined {
    return this._state$.value.meta;
  }

  public get subscriberId(): string | undefined {
    return this._state$.value.subscriber_id;
  }

  public get addressId(): string | undefined {
    return this._state$.value.address_id;
  }

  public get nodeId(): string | undefined {
    return this._state$.value.node_id;
  }

  /** @internal */
  public get value(): Partial<Member> {
    return this._state$.value;
  }

  /** Toggles the deafened state (mutes/unmutes incoming audio). */
  public async toggleDeaf(): Promise<void> {
    const method = toggleDeafMethod(this.deaf);
    const params = {};
    await this.executeMethod(this.id, method, params);
  }

  /** Toggles the hand-raised state. */
  public async toggleHandraise(): Promise<void> {
    await this.executeMethod(this.id, toggleHandraiseMethod(this.handraised), {});
  }

  /** Mutes the participant's audio. */
  public async mute(): Promise<void> {
    await this.executeMethod(this.id, 'call.mute', { channels: ['audio'] });
  }

  /** Unmutes the participant's audio. */
  public async unmute(): Promise<void> {
    await this.executeMethod(this.id, 'call.unmute', { channels: ['audio'] });
  }

  /** Toggles the participant's audio mute state. */
  public async toggleMute(): Promise<void> {
    return this.audioMuted ? this.unmute() : this.mute();
  }

  /** Mutes the participant's video. */
  public async muteVideo(): Promise<void> {
    await this.executeMethod(this.id, 'call.mute', { channels: ['video'] });
  }

  /** Unmutes the participant's video. */
  public async unmuteVideo(): Promise<void> {
    await this.executeMethod(this.id, 'call.unmute', { channels: ['video'] });
  }

  /** Toggles the participant's video mute state. */
  public async toggleMuteVideo(): Promise<void> {
    return this.videoMuted ? this.unmuteVideo() : this.muteVideo();
  }

  /** Toggles echo cancellation on the audio input. */
  public async toggleEchoCancellation(): Promise<void> {
    await this.executeMethod(this.id, 'call.audioflags.set', {
      echo_cancellation: !this.echoCancellation,
      auto_gain: this.autoGain,
      noise_suppression: this.noiseSuppression
    });
  }

  /** Toggles automatic gain control on the audio input. */
  public async toggleAudioInputAutoGain(): Promise<void> {
    await this.executeMethod(this.id, 'call.audioflags.set', {
      echo_cancellation: this.echoCancellation,
      auto_gain: !this.autoGain,
      noise_suppression: this.noiseSuppression
    });
  }

  /** Toggles noise suppression on the audio input. */
  public async toggleNoiseSuppression(): Promise<void> {
    await this.executeMethod(this.id, 'call.audioflags.set', {
      echo_cancellation: this.echoCancellation,
      auto_gain: this.autoGain,
      noise_suppression: !this.noiseSuppression
    });
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleLowbitrate(): Promise<void> {
    // NEEDS check backend implementation
    throw new UnimplementedError();
  }

  /** Sets the microphone input sensitivity level. */
  public async setAudioInputSensitivity(value: number): Promise<void> {
    await this.executeMethod(this.id, 'call.microphone.sensitivity.set', {
      sensitivity: value
    });
  }

  /** Sets the microphone input volume level. */
  public async setAudioInputVolume(value: number): Promise<void> {
    await this.executeMethod(this.id, 'call.microphone.volume.set', {
      volume: value
    });
  }

  /** Sets the speaker output volume level. */
  public async setAudioOutputVolume(value: number): Promise<void> {
    await this.executeMethod(this.id, 'call.speaker.volume.set', {
      volume: value
    });
  }

  /** Sets the participant's position in the video layout. */
  public async setPosition(value: VideoPosition): Promise<void> {
    await this.executeMethod(this.id, 'call.member.position.set', {
      position: value
    });
  }

  /** Removes this participant from the call. */
  public async remove(): Promise<void> {
    await this.executeMethod(this.id, 'call.member.remove', {});
  }

  /** Ends the call for this participant. */
  public async end(): Promise<void> {
    await this.executeMethod(this.id, 'call.end', {});
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async setMeta(_meta: Record<string, unknown>): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }
  // eslint-disable-next-line @typescript-eslint/require-await
  public async updateMeta(_meta: Record<string, unknown>): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async transfer(_options: Record<string, unknown>): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }

  public destroy(): void {
    // Cleanup callback reference - intentionally breaking type safety for cleanup
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-explicit-any
    this.executeMethod = undefined as any;
    super.destroy();
  }
}

/**
 * The local participant in a call, with additional device and media control.
 *
 * Extends {@link Participant} with screen sharing, device selection,
 * and local media stream management.
 */
export class SelfParticipant extends Participant implements CallSelfParticipant {
  /**
   * Capabilities for this participant.
   * Contains all capability flags as both observables and values.
   */
  public readonly capabilities: SelfCapabilities;

  constructor(
    id: string,
    executeMethod: ExecuteMethod,
    private vertoManager: VertoManager,
    deviceController: DeviceController
  ) {
    super(id, executeMethod, deviceController);
    this.capabilities = new SelfCapabilities();
  }

  public override destroy(): void {
    this.capabilities.destroy();
    super.destroy();
  }

  /** Starts sharing the local screen. */
  public async startScreenShare(): Promise<void> {
    try {
      await this.vertoManager.addScreenMedia();
    } catch (error) {
      logger.error('[Participant.startScreenShare] Screen share error:', error);
    }
  }

  /** Observable of the current screen share status. */
  public get screenShareStatus$(): Observable<ScreenShareStatus> {
    return this.vertoManager.screenShareStatus$;
  }

  /** Current screen share status. */
  public get screenShareStatus(): ScreenShareStatus {
    return this.vertoManager.screenShareStatus;
  }

  /** Stops the current screen share. */
  public async stopScreenShare(): Promise<void> {
    return this.vertoManager.removeScreenMedia();
  }

  /** Adds an additional media input device to the call. */
  public async addAdditionalDevice(options: MediaOptions): Promise<void> {
    try {
      await this.vertoManager.addInputDevice(options);
    } catch (error) {
      logger.error('[Participant.startScreenShare] Screen share error:', error);
    }
  }

  /** Removes an additional media input device by ID. */
  public async removeAdditionalDevice(id: string): Promise<void> {
    return this.vertoManager.removeInputDevices(id);
  }

  /** Adds or replaces the primary audio input device with optional constraints or stream. */
  public async addAudioInputDevice({
    constraints,
    stream
  }: {
    constraints?: MediaTrackConstraints;
    stream?: MediaStream;
  } = {}): Promise<void> {
    const audio = (constraints ?? stream) ? undefined : true;
    return this.vertoManager.addMainInputDevices({
      audio,
      inputAudioDeviceConstraints: constraints,
      inputAudioStream: stream
    });
  }

  /** Adds or replaces the primary video input device with optional constraints or stream. */
  public async addVideoInputDevice({
    constraints,
    stream
  }: {
    constraints?: MediaTrackConstraints;
    stream?: MediaStream;
  } = {}): Promise<void> {
    const video = (constraints ?? stream) ? undefined : true;
    return this.vertoManager.addMainInputDevices({
      video,
      inputVideoDeviceConstraints: constraints,
      inputVideoStream: stream
    });
  }

  /** Adds or replaces primary input devices (audio and/or video). */
  public async addInputDevices(options: MediaOptions = {}): Promise<void> {
    await this.vertoManager.addMainInputDevices(options);
  }

  /** Selects the audio input device for future calls. Optionally saves as a preference. */
  public selectAudioInputDevice(device: MediaDeviceInfo, options: SelectDeviceOptions = {}): void {
    this.deviceController.selectAudioInputDevice(device);
    if (options.savePreference) {
      PreferencesContainer.instance.preferredAudioInput = device;
    }
  }

  /** Updates the audio input track constraints for the active call. */
  public async setAudioInputDeviceConstraints(constraints: MediaTrackConstraints): Promise<void> {
    await this.vertoManager.updateMediaConstraints({ audio: constraints });
  }

  /** Updates both audio and video input track constraints for the active call. */
  public async setInputDevicesConstraints(constraints: {
    audio: MediaTrackConstraints;
    video: MediaTrackConstraints;
  }): Promise<void> {
    await this.vertoManager.updateMediaConstraints(constraints);
  }

  /** Selects the video input device for future calls. Optionally saves as a preference. */
  public selectVideoInputDevice(device: MediaDeviceInfo, options: SelectDeviceOptions = {}): void {
    this.deviceController.selectVideoInputDevice(device);
    if (options.savePreference) {
      PreferencesContainer.instance.preferredVideoInput = device;
    }
  }

  /** Updates the video input track constraints for the active call. */
  public async setVideoInputDeviceConstraints(constraints: MediaTrackConstraints): Promise<void> {
    await this.vertoManager.updateMediaConstraints({ video: constraints });
  }

  /** Selects the audio output device. Optionally saves as a preference. */
  public selectAudioOutputDevice(device: MediaDeviceInfo, options: SelectDeviceOptions = {}): void {
    this.deviceController.selectAudioOutputDevice(device);
    if (options.savePreference) {
      PreferencesContainer.instance.preferredAudioOutput = device;
    }
  }

  public async mute(): Promise<void> {
    try {
      await super.mute();
    } catch (error) {
      logger.warn(
        '[Participant.toggleAudioInput] Server Error while muting audio input, proceeding with local toggle anyway',
        error
      );
    } finally {
      this.vertoManager.muteMainAudioInputDevice();
    }
  }

  public async unmute(): Promise<void> {
    try {
      await super.unmute();
    } catch (error) {
      logger.warn(
        '[Participant.toggleAudioInput] Server Error while unmuting audio input, proceeding with local toggle anyway',
        error
      );
    } finally {
      await this.vertoManager.unmuteMainAudioInputDevice();
    }
  }

  public async muteVideo(): Promise<void> {
    try {
      await super.muteVideo();
    } catch (error) {
      logger.warn(
        '[Participant.toggleVideoInput] Server Error while muting video input, proceeding with local toggle anyway',
        error
      );
    } finally {
      this.vertoManager.muteMainVideoInputDevice();
    }
  }

  public async unmuteVideo(): Promise<void> {
    try {
      await super.unmuteVideo();
    } catch (error) {
      logger.warn(
        '[Participant.toggleVideoInput] Server Error while unmuting video input, proceeding with local toggle anyway',
        error
      );
    } finally {
      await this.vertoManager.unmuteMainVideoInputDevice();
    }
  }
}

/** Type guard that checks if a participant is the local {@link SelfParticipant}. */
export const isSelfParticipant = (participant: Participant): participant is SelfParticipant => {
  return participant instanceof SelfParticipant;
};
