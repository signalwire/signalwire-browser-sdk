import { filter, from, map, merge, takeUntil, tap } from 'rxjs';
import { v4 as uuid } from 'uuid';

import { Destroyable } from '../../behaviors/Destroyable';
import { ParticipantFactory } from '../../managers/ParticipantFactory';
import { filterAs } from '../../operators';
import { getValueFrom } from '../../utils/getValueFrom';
import { getLogger } from '../../utils/logger';
import { DependencyError, InvalidParams, UnimplementedError } from '../errors';
import { buildRPCRequest } from '../RPCMessages';
import {
  isCallStateMetadata,
  isCallUpdatedMetadata,
  isLayoutChangedMetadata,
  isMemberJoinedMetadata,
  isMemberLeftMetadata,
  isMemberTalkingMetadata,
  isMemberUpdatedMetadata,
  isSignalwireCallMetadata,
  isWebrtcMessageMetadata
} from '../RPCMessages/guards/events.guards';

import type { Address } from './Address';
import type { Participant, SelfParticipant } from './Participant';
import type { ClientSession } from '../../interfaces/ClientSession';
import type { DeviceController } from '../../interfaces/DeviceController';
import type { JSONRPCParams } from '../RPCMessages';
import type {
  CallStatus,
  CallOptions,
  CallManager,
  CallParticipant,
  CallSelfParticipant
} from './types/call.types';
import type { WebRTCVerto } from '../../interfaces/WebRTCVerto';
import type { CallEventsManager } from '../../managers/CallEventsManager';
import type { JSONRPCRequest, JSONRPCResponse } from '../RPCMessages/types/base';
import type { LayoutLayer } from '../RPCMessages/types/common';
import type {
  CallStatePayload,
  CallUpdatedPayload,
  LayoutChangedPayload,
  MemberJoinedPayload,
  MemberLeftPayload,
  MemberTalkingPayload,
  MemberUpdatedPayload
} from '../RPCMessages/types/events';
import type { CallDirection, VideoPosition } from '../types/call.types';
import type { MediaDirections } from '../types/media.types';
import type { PendingRPCOptions } from '../utils';
import type { Observable, BehaviorSubject } from 'rxjs';

const logger = getLogger();

/**
 * Manager instances returned by initialization callback
 */
export interface CallManagers {
  vertoManager: WebRTCVerto;
  callEventsManager: CallEventsManager;
}

/**
 * Initialization callback that creates managers for a Call instance
 * @param call - The WebRTCCall instance being initialized
 * @returns Manager instances for the call
 */
export type ManagerInitializer = (call: WebRTCCall) => CallManagers;

/**
 * Optional initialization configuration for Call constructor
 */
export interface CallInitialization {
  /**
   * Callback function that creates and wires manager instances
   */
  initializeManagers?: ManagerInitializer;
  /**
   * Device controller for media device access
   */
  deviceController?: DeviceController;
}

/**
 * Concrete WebRTC call implementation.
 *
 * Manages the full lifecycle of a call including signaling, media streams,
 * participants, layout, and event routing. Created via {@link SubscriberClient.dial}
 * or received as an inbound call.
 */
export class WebRTCCall extends Destroyable implements CallManager {
  /** Unique identifier for this call. */
  public readonly id: string;
  /** Destination URI this call was placed to. */
  public to?: string;
  protected readonly participantsMap = new Map<string, Participant>();
  private vertoManager!: WebRTCVerto;
  private callEventsManager!: CallEventsManager;
  private participantFactory: ParticipantFactory;
  private _errors$ = this.createSubject<Error>();
  private _status$: BehaviorSubject<CallStatus>;
  private _answered$ = this.createReplaySubject<boolean>();

  constructor(
    public clientSession: ClientSession,
    public options: CallOptions,
    public address?: Address,
    initialization?: CallInitialization
  ) {
    super();
    this.id = options.callId ?? uuid();
    this.to = options.to;

    if (initialization?.initializeManagers) {
      const managers = initialization.initializeManagers(this);
      this.vertoManager = managers.vertoManager;
      this.callEventsManager = managers.callEventsManager;
    } else {
      throw new DependencyError('WebRTCCall must be created via CallFactory');
    }

    if (options.initOffer) {
      this._status$ = this.createBehaviorSubject<CallStatus>('ringing');
    } else {
      this._status$ = this.createBehaviorSubject<CallStatus>('new');
    }

    // Device controller must be provided via initialization
    if (!initialization.deviceController) {
      throw new DependencyError('deviceController must be provided via CallInitialization');
    }
    const { deviceController } = initialization;

    // Create participant factory with bound executeMethod
    this.participantFactory = new ParticipantFactory(
      this.executeMethod.bind(this),
      this.vertoManager,
      deviceController
    );
  }

  /** Observable stream of errors from media, signaling, and peer connection layers. */
  public get errors$(): Observable<Error> {
    return this._errors$.asObservable();
  }

  /** @internal Push an error to the call's error stream. */
  public emitError(error: Error): void {
    this._errors$.next(error);
  }

  /** Whether this call is `'inbound'` or `'outbound'`. */
  public get direction(): CallDirection {
    return this.options.initOffer ? 'inbound' : 'outbound';
  }

  /** Observable of the address associated with this call. */
  public get address$(): Observable<Address | undefined> {
    return from([this.address]);
  }

  /** Display name of the caller. */
  public get fromName(): string | undefined {
    return this.options.fromName;
  }

  /** Address URI of the caller. */
  public get from(): string | undefined {
    return this.options.from;
  }

  /** Display name of the callee. */
  public get toName(): string | undefined {
    return this.options.toName;
  }

  /** Toggles the raise-hand priority flag for the call. @throws {UnimplementedError} Not yet implemented. */
  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleRaiseHandPriority(): Promise<void> {
    // TODO
    throw new UnimplementedError();
  }

  /** Toggles whether incoming video is received. @throws {UnimplementedError} Not yet implemented. */
  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleIncomingVideo(): Promise<void> {
    throw new UnimplementedError();
  }

  /** Toggles whether incoming audio is received. @throws {UnimplementedError} Not yet implemented. */
  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleIncomingAudio(): Promise<void> {
    throw new UnimplementedError();
  }

  /** @internal Registers an additional call ID for event routing. */
  public addCallId(callId: string): void {
    this.callEventsManager.addCallId(callId);
  }

  /** List of capabilities available in the current call. */
  public get capabilities(): string[] {
    return this.callEventsManager.capabilities;
  }

  /** Current snapshot of all participants in the call. */
  public get participants(): CallParticipant[] {
    return Array.from(this.participantsMap.values());
  }

  /** The local participant, or `null` if not yet joined. */
  public get self(): CallSelfParticipant | null {
    return this.callEventsManager.self;
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async toggleLock(): Promise<void> {
    // TODO
    throw new UnimplementedError();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async toggleHold(): Promise<void> {
    // TODO
    throw new UnimplementedError();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async startRecording(): Promise<void> {
    // NEEDS check backend API status
    throw new UnimplementedError();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async startStreaming(): Promise<void> {
    // V3 VIDEO
    // NEEDS check backend API status
    throw new UnimplementedError();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async setMeta(_meta: Record<string, unknown>): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }
  // eslint-disable-next-line @typescript-eslint/require-await
  async updateMeta(_meta: Record<string, unknown>): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }

  /** Toggles noise reduction on the call. @throws {UnimplementedError} Not yet implemented. */
  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleDenoise(): Promise<void> {
    // TODO
    throw new UnimplementedError();
  }

  /** Observable of layout layer positions for all participants. */
  public get layoutLayers$(): Observable<LayoutLayer[]> {
    return this.callEventsManager.layoutLayers$;
  }

  /** Current snapshot of layout layers. */
  public get layoutLayers(): LayoutLayer[] {
    return this.callEventsManager.layoutLayers;
  }

  /** Executes a Verto RPC method targeting a specific participant. */
  public async executeMethod<T extends JSONRPCResponse = JSONRPCResponse>(
    target: string,
    method: string,
    args: Record<string, unknown>
  ): Promise<T> {
    const params = this.buildMethodParams(target, args);

    const request = buildRPCRequest({
      method,
      params
    });

    try {
      return await this.clientSession.execute(request);
    } catch (error) {
      logger.error(`[Call] Error executing method ${method} with params`, params, error);
      throw error;
    }
  }

  private buildMethodParams(target: string, args: Record<string, unknown>): JSONRPCParams {
    const reference = {
      node_id: this.nodeId,
      call_id: this.id
    };
    return {
      ...args,
      self: {
        ...reference,
        member_id: this.vertoManager.selfId
      },
      target: {
        ...reference,
        member_id: target
      }
    };
  }

  /** Observable of the current call status (e.g. `'ringing'`, `'connected'`). */
  public get status$(): Observable<CallStatus> {
    return merge(this._status$.asObservable(), this.vertoManager.signalingStatus$);
  }
  /** Observable of the participants list, emits on join/leave/update. */
  public get participants$(): Observable<CallParticipant[]> {
    return this.callEventsManager.participants$;
  }
  /** Observable of the local (self) participant. */
  public get self$(): Observable<CallSelfParticipant> {
    return this.callEventsManager.self$;
  }
  /** Observable indicating whether the call is being recorded. */
  public get recording$(): Observable<boolean> {
    return this.callEventsManager.recording$;
  }

  /** Observable indicating whether the call is being streamed. */
  public get streaming$(): Observable<boolean> {
    return this.callEventsManager.streaming$;
  }

  /** Observable indicating whether raise-hand priority is active. */
  public get raiseHandPriority$(): Observable<boolean> {
    return this.callEventsManager.raiseHandPriority$;
  }

  /** Observable indicating whether the call room is locked. */
  public get locked$(): Observable<boolean> {
    return this.callEventsManager.locked$;
  }

  /** Observable of custom metadata associated with the call. */
  public get meta$(): Observable<Record<string, unknown>> {
    return this.callEventsManager.meta$;
  }

  /** Observable of the call's capability flags. */
  public get capabilities$(): Observable<string[]> {
    return this.callEventsManager.capabilities$;
  }

  /** Observable of the current layout name. */
  public get layout$(): Observable<string> {
    return this.callEventsManager.layout$;
  }

  /** Current call status. */
  public get status(): CallStatus {
    return this._status$.value;
  }

  /** Whether the call is currently being recorded. */
  public get recording(): boolean {
    return this.callEventsManager.recording;
  }

  /** Whether the call is currently being streamed. */
  public get streaming(): boolean {
    return this.callEventsManager.streaming;
  }

  /** Whether raise-hand priority is active. */
  public get raiseHandPriority(): boolean {
    return this.callEventsManager.raiseHandPriority;
  }

  /** Whether the call room is locked. */
  public get locked(): boolean {
    return this.callEventsManager.locked;
  }

  /** Current custom metadata of the call. */
  public get meta(): Record<string, unknown> {
    return this.callEventsManager.meta;
  }

  /** Current layout name, or `undefined` if not set. */
  public get layout(): string | undefined {
    return this.callEventsManager.layout;
  }

  /** Observable of available layout names. */
  public get layouts$(): Observable<string[]> {
    return this.callEventsManager.layouts$;
  }

  /** Current snapshot of available layout names. */
  public get layouts(): string[] {
    return this.callEventsManager.layouts;
  }

  /** Observable of the local media stream (camera/microphone). */
  public get localStream$(): Observable<MediaStream> {
    return this.vertoManager.localStream$;
  }
  /** Current local media stream, or `null` if not available. */
  public get localStream(): MediaStream | null {
    return this.vertoManager.localStream;
  }
  /** Observable of the remote media stream from the far end. */
  public get remoteStream$(): Observable<MediaStream> {
    return this.vertoManager.remoteStream$;
  }
  /** Current remote media stream, or `null` if not available. */
  public get remoteStream(): MediaStream | null {
    return this.vertoManager.remoteStream;
  }

  /** @internal */
  public createParticipant(
    memberId: string,
    selfId?: string | null
  ): Participant | SelfParticipant {
    // Use provided selfId (from call.joined event) or fall back to vertoManager.selfId
    const effectiveSelfId = selfId ?? this.vertoManager.selfId;
    if (memberId === effectiveSelfId) {
      return this.participantFactory.createSelfParticipant(memberId);
    }
    return this.participantFactory.createParticipant(memberId);
  }

  /** Observable of the current audio/video send/receive directions. */
  public get mediaDirections$(): Observable<MediaDirections> {
    return this.vertoManager.mediaDirections$;
  }

  /** Current audio/video send/receive directions. */
  public get mediaDirections(): MediaDirections {
    return this.vertoManager.mediaDirections;
  }

  protected get participantsId$(): Observable<string[]> {
    return this.participants$.pipe(
      map((participants) => participants.map((participant) => participant.id))
    );
  }

  /** Executes a raw JSON-RPC request on the client session. */
  public async execute<T extends JSONRPCResponse = JSONRPCResponse>(
    request: JSONRPCRequest,
    options?: PendingRPCOptions
  ): Promise<T> {
    return this.clientSession.execute(request, options);
  }

  /** Observable of the local participant's member ID. */
  public get selfId$(): Observable<string | null> {
    return this.vertoManager.selfId$;
  }

  /** Local participant's member ID, or `null` if not joined. */
  public get selfId(): string | null {
    return this.vertoManager.selfId;
  }

  /** Observable of the server node ID handling this call. */
  public get nodeId$(): Observable<string | null> {
    return this.vertoManager.nodeId$;
  }

  /** Server node ID handling this call, or `null`. */
  public get nodeId(): string | null {
    return this.vertoManager.nodeId;
  }

  private isCallSessionEvent(event: unknown): event is Event {
    // TODO improve event type checking
    try {
      logger.debug('[Call] Checking if event is for this call session:', event);
      const callId =
        getValueFrom<string>(event, 'params.params.callID') ??
        getValueFrom<string>(event, 'params.call_id');
      const roomSessionId = getValueFrom<string>(event, 'params.room_session_id');
      logger.debug(
        `[Call] Extracted session identifiers callID: ${callId} and roomSessionID: ${roomSessionId} from event:`
      );
      return (
        callId === this.id ||
        (!!callId && this.callEventsManager.isCallIdValid(callId)) ||
        (!!roomSessionId && this.callEventsManager.isRoomSessionIdValid(roomSessionId))
      );
    } catch (error) {
      logger.error('[Call] Error checking if event is for this call session:', error);
      return false;
    }
  }

  private get callSessionEvents$() {
    return this.clientSession.signalingEvent$.pipe(
      filter((event) => this.isCallSessionEvent(event)),
      tap((event) => logger.debug('[Call] Received call session event:', event)),
      takeUntil(this.destroyed$)
    );
  }

  /** Observable of call-updated events. */
  public get callUpdated$(): Observable<CallUpdatedPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isCallUpdatedMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }
  /** Observable of member-joined events. */
  public get memberJoined$(): Observable<MemberJoinedPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isMemberJoinedMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  /** Observable of member-left events. */
  public get memberLeft$(): Observable<MemberLeftPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isMemberLeftMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }
  /** Observable of member-updated events (mute, volume, etc.). */
  public get memberUpdated$(): Observable<MemberUpdatedPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isMemberUpdatedMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  /** Observable of member-talking events (speech start/stop). */
  public get memberTalking$(): Observable<MemberTalkingPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isMemberTalkingMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  /** Observable of call state-change events. */
  public get callStates$(): Observable<CallStatePayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isCallStateMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  /** Observable of layout-changed events. */
  public get layoutUpdates$(): Observable<LayoutChangedPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isLayoutChangedMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  /** Underlying `RTCPeerConnection`, for advanced use cases. */
  public get rtcPeerConnection(): RTCPeerConnection | undefined {
    return this.vertoManager.mainPeerConnection.peerConnection;
  }
  /** Observable of raw signaling events as plain objects. */
  public get signalingEvent$(): Observable<Record<string, unknown>> {
    return this.callEvent$.pipe(
      map((event) => JSON.parse(JSON.stringify(event)) as Record<string, unknown>)
    );
  }

  /** Observable of WebRTC-specific signaling messages. */
  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
  public get webrtcMessages$() {
    return this.callSessionEvents$.pipe(
      filterAs(isWebrtcMessageMetadata, 'params'),
      tap((event) => logger.debug('[Call] Event is a WebRTC message event:', event)),
      takeUntil(this.destroyed$)
    );
  }

  /** Observable of call-level signaling events. */
  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
  public get callEvent$() {
    return this.callSessionEvents$.pipe(
      filterAs(isSignalwireCallMetadata, 'params'),
      tap((event) => logger.debug('[Call] Event is a call event:', event)),
      takeUntil(this.destroyed$)
    );
  }

  /** Observable of layout-changed signaling events. */
  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
  public get layoutEvent$() {
    return this.callEvent$.pipe(filterAs(isLayoutChangedMetadata, 'params'));
  }

  /** Hangs up the call and releases all resources. */
  async hangup(): Promise<void> {
    this._status$.next('disconnecting');
    try {
      await this.vertoManager.bye();
    } finally {
      this._status$.next('destroyed');
      this.destroy();
    }
  }

  /** Sends DTMF digits (e.g. `'1234#'`) on the call. */
  async sendDigits(dtmf: string): Promise<void> {
    return this.vertoManager.sendDigits(dtmf);
  }

  /** Accepts an inbound call. */
  public answer(): void {
    this._answered$.next(true);
  }

  /** Rejects an inbound call. */
  public reject(): void {
    this._answered$.next(false);
  }

  /** Observable that emits `true` when answered, `false` when rejected. */
  public get answered$(): Observable<boolean> {
    return this._answered$.asObservable();
  }

  /**
   * Sets the call layout and participant positions.
   * @param layout - Layout name (must be one of {@link layouts}).
   * @param positions - Map of member IDs to video positions.
   */
  async setLayout(layout: string, positions: Record<string, VideoPosition>): Promise<void> {
    if (!this.layouts.includes(layout)) {
      throw new InvalidParams(
        `Layout ${layout} is not available in the current call layouts: ${this.layouts.join(', ')}`
      );
    }
    if (!this.selfId) {
      throw new DependencyError('Self ID is not available');
    }

    await this.executeMethod(this.selfId, 'call.layout.set', {
      layout,
      positions
    });
  }

  /** Transfers the call to other participants. @throws {UnimplementedError} Not yet implemented. */
  // eslint-disable-next-line @typescript-eslint/require-await
  public async transfer(
    _participants: CallParticipant[],
    _options: Record<string, unknown>
  ): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }

  /** Destroys the call, releasing all resources and subscriptions. */
  public destroy(): void {
    this.vertoManager.destroy();
    this.callEventsManager.destroy();
    this.participantsMap.clear();
    super.destroy();
  }
}
