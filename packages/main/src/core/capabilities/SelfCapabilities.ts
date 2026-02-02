import { distinctUntilChanged, map } from 'rxjs';

import { computeCapabilities } from './computeCapabilities';
import { DEFAULT_CALL_CAPABILITIES } from './types';
import { Destroyable } from '../../behaviors/Destroyable';

import type { CallCapabilitiesState, MemberCapabilities, OnOffCapability } from './types';
import type { Observable } from 'rxjs';

/**
 * SelfCapabilities manages the capability state for the self participant.
 *
 * Capabilities are received from the server via `call.joined` events and determine
 * what actions the current participant is allowed to perform.
 *
 * Each capability is exposed as both:
 * - An observable (e.g., `end$`) for reactive state management
 * - A synchronous getter (e.g., `end`) for immediate access
 *
 * When a new `call.joined` event is received, the capabilities state is
 * completely replaced (not merged).
 */
export class SelfCapabilities extends Destroyable {
  private _state$ = this.createBehaviorSubject<CallCapabilitiesState>(DEFAULT_CALL_CAPABILITIES);

  /**
   * Updates the capabilities state from raw capability strings.
   * This completely replaces the current state.
   *
   * @param capabilities - Raw capability strings from the server
   * @internal
   */
  public updateFromRaw(capabilities: string[]): void {
    const newState = computeCapabilities(capabilities);
    this._state$.next(newState);
  }

  // ============================================
  // Self member capabilities
  // ============================================

  /** Observable for self member capabilities */
  public get self$(): Observable<MemberCapabilities> {
    return this._state$.pipe(
      map((state) => state.self),
      distinctUntilChanged()
    );
  }

  /** Current self member capabilities */
  public get self(): MemberCapabilities {
    return this._state$.value.self;
  }

  // Self member - mute audio
  public get selfMuteAudio$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.self.muteAudio),
      distinctUntilChanged()
    );
  }

  public get selfMuteAudio(): OnOffCapability {
    return this._state$.value.self.muteAudio;
  }

  // Self member - mute video
  public get selfMuteVideo$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.self.muteVideo),
      distinctUntilChanged()
    );
  }

  public get selfMuteVideo(): OnOffCapability {
    return this._state$.value.self.muteVideo;
  }

  // Self member - deaf
  public get selfDeaf$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.self.deaf),
      distinctUntilChanged()
    );
  }

  public get selfDeaf(): OnOffCapability {
    return this._state$.value.self.deaf;
  }

  // Self member - raisehand
  public get selfRaisehand$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.self.raisehand),
      distinctUntilChanged()
    );
  }

  public get selfRaisehand(): OnOffCapability {
    return this._state$.value.self.raisehand;
  }

  // Self member - microphone volume
  public get selfMicrophoneVolume$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.self.microphoneVolume),
      distinctUntilChanged()
    );
  }

  public get selfMicrophoneVolume(): boolean {
    return this._state$.value.self.microphoneVolume;
  }

  // Self member - microphone sensitivity
  public get selfMicrophoneSensitivity$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.self.microphoneSensitivity),
      distinctUntilChanged()
    );
  }

  public get selfMicrophoneSensitivity(): boolean {
    return this._state$.value.self.microphoneSensitivity;
  }

  // Self member - speaker volume
  public get selfSpeakerVolume$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.self.speakerVolume),
      distinctUntilChanged()
    );
  }

  public get selfSpeakerVolume(): boolean {
    return this._state$.value.self.speakerVolume;
  }

  // Self member - position
  public get selfPosition$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.self.position),
      distinctUntilChanged()
    );
  }

  public get selfPosition(): boolean {
    return this._state$.value.self.position;
  }

  // Self member - meta
  public get selfMeta$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.self.meta),
      distinctUntilChanged()
    );
  }

  public get selfMeta(): boolean {
    return this._state$.value.self.meta;
  }

  // Self member - remove
  public get selfRemove$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.self.remove),
      distinctUntilChanged()
    );
  }

  public get selfRemove(): boolean {
    return this._state$.value.self.remove;
  }

  // Self member - audio flags
  public get selfAudioFlags$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.self.audioFlags),
      distinctUntilChanged()
    );
  }

  public get selfAudioFlags(): boolean {
    return this._state$.value.self.audioFlags;
  }

  // ============================================
  // Member capabilities (other participants)
  // ============================================

  /** Observable for other member capabilities */
  public get member$(): Observable<MemberCapabilities> {
    return this._state$.pipe(
      map((state) => state.member),
      distinctUntilChanged()
    );
  }

  /** Current other member capabilities */
  public get member(): MemberCapabilities {
    return this._state$.value.member;
  }

  // Member - mute audio
  public get memberMuteAudio$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.member.muteAudio),
      distinctUntilChanged()
    );
  }

  public get memberMuteAudio(): OnOffCapability {
    return this._state$.value.member.muteAudio;
  }

  // Member - mute video
  public get memberMuteVideo$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.member.muteVideo),
      distinctUntilChanged()
    );
  }

  public get memberMuteVideo(): OnOffCapability {
    return this._state$.value.member.muteVideo;
  }

  // Member - deaf
  public get memberDeaf$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.member.deaf),
      distinctUntilChanged()
    );
  }

  public get memberDeaf(): OnOffCapability {
    return this._state$.value.member.deaf;
  }

  // Member - raisehand
  public get memberRaisehand$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.member.raisehand),
      distinctUntilChanged()
    );
  }

  public get memberRaisehand(): OnOffCapability {
    return this._state$.value.member.raisehand;
  }

  // Member - microphone volume
  public get memberMicrophoneVolume$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.member.microphoneVolume),
      distinctUntilChanged()
    );
  }

  public get memberMicrophoneVolume(): boolean {
    return this._state$.value.member.microphoneVolume;
  }

  // Member - microphone sensitivity
  public get memberMicrophoneSensitivity$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.member.microphoneSensitivity),
      distinctUntilChanged()
    );
  }

  public get memberMicrophoneSensitivity(): boolean {
    return this._state$.value.member.microphoneSensitivity;
  }

  // Member - speaker volume
  public get memberSpeakerVolume$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.member.speakerVolume),
      distinctUntilChanged()
    );
  }

  public get memberSpeakerVolume(): boolean {
    return this._state$.value.member.speakerVolume;
  }

  // Member - position
  public get memberPosition$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.member.position),
      distinctUntilChanged()
    );
  }

  public get memberPosition(): boolean {
    return this._state$.value.member.position;
  }

  // Member - meta
  public get memberMeta$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.member.meta),
      distinctUntilChanged()
    );
  }

  public get memberMeta(): boolean {
    return this._state$.value.member.meta;
  }

  // Member - remove
  public get memberRemove$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.member.remove),
      distinctUntilChanged()
    );
  }

  public get memberRemove(): boolean {
    return this._state$.value.member.remove;
  }

  // Member - audio flags
  public get memberAudioFlags$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.member.audioFlags),
      distinctUntilChanged()
    );
  }

  public get memberAudioFlags(): boolean {
    return this._state$.value.member.audioFlags;
  }

  // ============================================
  // Call-level capabilities
  // ============================================

  /** Observable for end call capability */
  public get end$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.end),
      distinctUntilChanged()
    );
  }

  /** Current end call capability */
  public get end(): boolean {
    return this._state$.value.end;
  }

  /** Observable for set layout capability */
  public get setLayout$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.setLayout),
      distinctUntilChanged()
    );
  }

  /** Current set layout capability */
  public get setLayout(): boolean {
    return this._state$.value.setLayout;
  }

  /** Observable for send digit capability */
  public get sendDigit$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.sendDigit),
      distinctUntilChanged()
    );
  }

  /** Current send digit capability */
  public get sendDigit(): boolean {
    return this._state$.value.sendDigit;
  }

  /** Observable for vmuted hide capability */
  public get vmutedHide$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.vmutedHide),
      distinctUntilChanged()
    );
  }

  /** Current vmuted hide capability */
  public get vmutedHide(): OnOffCapability {
    return this._state$.value.vmutedHide;
  }

  /** Observable for lock capability */
  public get lock$(): Observable<OnOffCapability> {
    return this._state$.pipe(
      map((state) => state.lock),
      distinctUntilChanged()
    );
  }

  /** Current lock capability */
  public get lock(): OnOffCapability {
    return this._state$.value.lock;
  }

  /** Observable for device capability */
  public get device$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.device),
      distinctUntilChanged()
    );
  }

  /** Current device capability */
  public get device(): boolean {
    return this._state$.value.device;
  }

  /** Observable for screenshare capability */
  public get screenshare$(): Observable<boolean> {
    return this._state$.pipe(
      map((state) => state.screenshare),
      distinctUntilChanged()
    );
  }

  /** Current screenshare capability */
  public get screenshare(): boolean {
    return this._state$.value.screenshare;
  }

  // ============================================
  // Full state access
  // ============================================

  /** Observable for the full capabilities state */
  public get state$(): Observable<CallCapabilitiesState> {
    return this._state$.asObservable();
  }

  /** Current full capabilities state */
  public get state(): CallCapabilitiesState {
    return this._state$.value;
  }
}
