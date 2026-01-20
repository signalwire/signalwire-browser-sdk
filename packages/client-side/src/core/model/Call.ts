import { filter, from, map, merge, takeUntil, tap } from 'rxjs';
import { v4 as uuid } from 'uuid';

import { Destroyable } from '../../behaviors/Destroyable';
import { QualityMetricsController } from '../../controllers/QualityMetricsController';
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
import type { CallSessionProvider } from '../../interfaces/CallSessionProvider';
import type { DeviceController } from '../../interfaces/DeviceController';
import type { JSONRPCParams } from '../RPCMessages';
import type { CallStatus, CallOptions, CallInterface } from './types/call.types';
import type { CallEventsManagerProvider } from '../../interfaces/CallEventsManagerProvider';
import type { WebRTCVertoManagerProvider } from '../../interfaces/WebRTCVertoManagerProvider';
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
  vertoManager: WebRTCVertoManagerProvider;
  callEventsManager: CallEventsManagerProvider;
}

/**
 * Initialization callback that creates managers for a Call instance
 * @param call - The WebRTCCallSession instance being initialized
 * @returns Manager instances for the call
 */
export type ManagerInitializer = (call: WebRTCCallSession) => CallManagers;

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

export abstract class CallSession extends Destroyable implements CallInterface {
  public readonly id!: string;
  public to?: string | undefined;
  protected readonly participantsMap = new Map<string, Participant>();
  constructor(
    public clientSession: CallSessionProvider,
    public options: CallOptions,
    public address?: Address
  ) {
    super();
    this.id = options.callId ?? uuid();
    this.to = options.to;
  }

  public abstract get capabilities(): string[];

  public abstract get participants(): Participant[];
  public abstract get self(): SelfParticipant | null;
  public abstract get status$(): Observable<CallStatus>;

  public abstract get participants$(): Observable<Participant[]>;
  public abstract get self$(): Observable<SelfParticipant>;
  public abstract get recording$(): Observable<boolean>;
  public abstract get streaming$(): Observable<boolean>;
  public abstract get raiseHandPriority$(): Observable<boolean>;
  public abstract get locked$(): Observable<boolean>;
  public abstract get meta$(): Observable<Record<string, unknown>>;
  public abstract get capabilities$(): Observable<string[]>;
  public abstract get localStream$(): Observable<MediaStream>;
  public abstract get remoteStream$(): Observable<MediaStream>;
  public abstract get localStream(): MediaStream | null;
  public abstract get remoteStream(): MediaStream | null;
  public abstract get layout$(): Observable<string>;
  public abstract get layout(): string | undefined;
  public abstract get layouts$(): Observable<string[]>;
  public abstract get layouts(): string[];
  public abstract get layoutLayers$(): Observable<LayoutLayer[]>;
  public abstract get layoutLayers(): LayoutLayer[];
  public abstract get rtcPeerConnection(): RTCPeerConnection | undefined;
  public abstract get signalingEvent$(): Observable<Record<string, unknown>>;
  public abstract get quality(): QualityMetricsController;

  public get direction(): CallDirection {
    return this.options.initOffer ? 'inbound' : 'outbound';
  }

  public get address$(): Observable<Address | undefined> {
    return from([this.address]);
  }

  public abstract createParticipant(memberId: string, selfId?: string | null): Participant | SelfParticipant;

  abstract toggleLock(): Promise<void>;
  abstract toggleHold(): Promise<void>;
  abstract setLayout(layout: string, positions: Record<string, VideoPosition>): Promise<void>;
  abstract startRecording(): Promise<void>;
  abstract executeMethod<T extends JSONRPCResponse = JSONRPCResponse>(
    target: string,
    method: string,
    args: Record<string, unknown>
  ): Promise<T>;
  abstract startStreaming(): Promise<void>;
  abstract setMeta(meta: Record<string, unknown>): Promise<void>;
  abstract updateMeta(meta: Record<string, unknown>): Promise<void>;
  abstract toggleDenoise(): Promise<void>;
  abstract answer(): void;
  abstract reject(): void;

  abstract transfer(
    participants: Partial<Participant[]>,
    options: Record<string, unknown>
  ): Promise<void>;

  public abstract get status(): CallStatus;
  public abstract get recording(): boolean;
  public abstract get streaming(): boolean;
  public abstract get raiseHandPriority(): boolean;
  public abstract get locked(): boolean;
  public abstract get meta(): Record<string, unknown>;
  public abstract get mediaDirections$(): Observable<MediaDirections>;
  public abstract get mediaDirections(): MediaDirections;
  public abstract toggleIncomingVideo(): Promise<void>;
  public abstract toggleIncomingAudio(): Promise<void>;
  abstract hangup(): Promise<void>;
  abstract sendDigits(dtmf: string): Promise<void>;
  abstract toggleRaiseHandPriority(): Promise<void>;

  public get fromName(): string | undefined {
    return this.options.fromName;
  }

  public get from(): string | undefined {
    return this.options.from;
  }
  public get toName(): string | undefined {
    return this.options.toName;
  }
}
export class WebRTCCallSession extends CallSession {
  private vertoManager!: WebRTCVertoManagerProvider;
  private callEventsManager!: CallEventsManagerProvider;
  private participantFactory: ParticipantFactory;
  private qualityMetricsController: QualityMetricsController;
  private _status$: BehaviorSubject<CallStatus>;
  private _answered$ = this.createReplaySubject<boolean>();

  constructor(
    clientSession: CallSessionProvider,
    public options: CallOptions,
    public address?: Address,
    initialization?: CallInitialization
  ) {
    super(clientSession, options, address);

    if (initialization?.initializeManagers) {
      const managers = initialization.initializeManagers(this);
      this.vertoManager = managers.vertoManager;
      this.callEventsManager = managers.callEventsManager;
    } else {
      throw new DependencyError('WebRTCCallSession must be created via CallFactory');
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

    // Initialize quality metrics controller
    this.qualityMetricsController = new QualityMetricsController();

    // Start quality monitoring when call becomes connected
    this.subscribeTo(this.status$.pipe(filter((status) => status === 'connected')), () => {
      const pc = this.rtcPeerConnection;
      if (pc) {
        this.qualityMetricsController.start(pc);
      }
    });
  }
  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleRaiseHandPriority(): Promise<void> {
    // TODO
    throw new UnimplementedError();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleIncomingVideo(): Promise<void> {
    throw new UnimplementedError();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleIncomingAudio(): Promise<void> {
    throw new UnimplementedError();
  }

  public addCallId(callId: string): void {
    this.callEventsManager.addCallId(callId);
  }

  public get capabilities(): string[] {
    return this.callEventsManager.capabilities;
  }

  public get participants(): Participant[] {
    return Array.from(this.participantsMap.values());
  }

  public get self(): SelfParticipant | null {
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

  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleDenoise(): Promise<void> {
    // TODO
    throw new UnimplementedError();
  }

  public get layoutLayers$(): Observable<LayoutLayer[]> {
    return this.callEventsManager.layoutLayers$;
  }

  public get layoutLayers(): LayoutLayer[] {
    return this.callEventsManager.layoutLayers;
  }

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

  public get status$(): Observable<CallStatus> {
    return merge(this._status$.asObservable(), this.vertoManager.signalingStatus$);
  }
  public get participants$(): Observable<Participant[]> {
    return this.callEventsManager.participants$;
  }
  public get self$(): Observable<SelfParticipant> {
    return this.callEventsManager.self$;
  }
  public get recording$(): Observable<boolean> {
    return this.callEventsManager.recording$;
  }

  public get streaming$(): Observable<boolean> {
    return this.callEventsManager.streaming$;
  }

  public get raiseHandPriority$(): Observable<boolean> {
    return this.callEventsManager.raiseHandPriority$;
  }

  public get locked$(): Observable<boolean> {
    return this.callEventsManager.locked$;
  }

  public get meta$(): Observable<Record<string, unknown>> {
    return this.callEventsManager.meta$;
  }

  public get capabilities$(): Observable<string[]> {
    return this.callEventsManager.capabilities$;
  }

  public get layout$(): Observable<string> {
    return this.callEventsManager.layout$;
  }

  public get status(): CallStatus {
    return this._status$.value;
  }

  public get recording(): boolean {
    return this.callEventsManager.recording;
  }

  public get streaming(): boolean {
    return this.callEventsManager.streaming;
  }

  public get raiseHandPriority(): boolean {
    return this.callEventsManager.raiseHandPriority;
  }

  public get locked(): boolean {
    return this.callEventsManager.locked;
  }

  public get meta(): Record<string, unknown> {
    return this.callEventsManager.meta;
  }

  public get layout(): string | undefined {
    return this.callEventsManager.layout;
  }

  public get layouts$(): Observable<string[]> {
    return this.callEventsManager.layouts$;
  }

  public get layouts(): string[] {
    return this.callEventsManager.layouts;
  }

  public get localStream$(): Observable<MediaStream> {
    return this.vertoManager.localStream$;
  }
  public get localStream(): MediaStream | null {
    return this.vertoManager.localStream;
  }
  public get remoteStream$(): Observable<MediaStream> {
    return this.vertoManager.remoteStream$;
  }
  public get remoteStream(): MediaStream | null {
    return this.vertoManager.remoteStream;
  }

  /** @internal */
  public createParticipant(memberId: string, selfId?: string | null): Participant | SelfParticipant {
    // Use provided selfId (from call.joined event) or fall back to vertoManager.selfId
    const effectiveSelfId = selfId ?? this.vertoManager.selfId;
    if (memberId === effectiveSelfId) {
      return this.participantFactory.createSelfParticipant(memberId);
    }
    return this.participantFactory.createParticipant(memberId);
  }

  public get mediaDirections$(): Observable<MediaDirections> {
    return this.vertoManager.mediaDirections$;
  }

  public get mediaDirections(): MediaDirections {
    return this.vertoManager.mediaDirections;
  }

  protected get participantsId$(): Observable<string[]> {
    return this.participants$.pipe(
      map((participants) => participants.map((participant) => participant.id))
    );
  }

  public async execute<T extends JSONRPCResponse = JSONRPCResponse>(
    request: JSONRPCRequest,
    options?: PendingRPCOptions
  ): Promise<T> {
    return this.clientSession.execute(request, options);
  }

  public get selfId$(): Observable<string | null> {
    return this.vertoManager.selfId$;
  }

  public get selfId(): string | null {
    return this.vertoManager.selfId;
  }

  public get nodeId$(): Observable<string | null> {
    return this.vertoManager.nodeId$;
  }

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

  public get callUpdated$(): Observable<CallUpdatedPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isCallUpdatedMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }
  public get memberJoined$(): Observable<MemberJoinedPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isMemberJoinedMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  public get memberLeft$(): Observable<MemberLeftPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isMemberLeftMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }
  public get memberUpdated$(): Observable<MemberUpdatedPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isMemberUpdatedMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  public get memberTalking$(): Observable<MemberTalkingPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isMemberTalkingMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  public get callStates$(): Observable<CallStatePayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isCallStateMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  public get layoutUpdates$(): Observable<LayoutChangedPayload> {
    return this.callSessionEvents$.pipe(
      filterAs(isLayoutChangedMetadata, 'params'),
      takeUntil(this.destroyed$)
    );
  }

  public get rtcPeerConnection(): RTCPeerConnection | undefined {
    return this.vertoManager.mainPeerConnection.peerConnection;
  }

  public get quality(): QualityMetricsController {
    return this.qualityMetricsController;
  }
  public get signalingEvent$(): Observable<Record<string, unknown>> {
    return this.callEvent$.pipe(
      map((event) => JSON.parse(JSON.stringify(event)) as Record<string, unknown>)
    );
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
  public get webrtcMessages$() {
    return this.callSessionEvents$.pipe(
      filterAs(isWebrtcMessageMetadata, 'params'),
      tap((event) => logger.debug('[Call] Event is a WebRTC message event:', event)),
      takeUntil(this.destroyed$)
    );
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
  public get callEvent$() {
    return this.callSessionEvents$.pipe(
      filterAs(isSignalwireCallMetadata, 'params'),
      tap((event) => logger.debug('[Call] Event is a call event:', event)),
      takeUntil(this.destroyed$)
    );
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
  public get layoutEvent$() {
    return this.callEvent$.pipe(filterAs(isLayoutChangedMetadata, 'params'));
  }

  async hangup(): Promise<void> {
    this._status$.next('disconnecting');
    try {
      await this.vertoManager.bye();
    } finally {
      this._status$.next('destroyed');
      this.destroy();
    }
  }

  async sendDigits(dtmf: string): Promise<void> {
    return this.vertoManager.sendDigits(dtmf);
  }

  public answer(): void {
    this._answered$.next(true);
  }

  public reject(): void {
    this._answered$.next(false);
  }

  public get answered$(): Observable<boolean> {
    return this._answered$.asObservable();
  }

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

  // eslint-disable-next-line @typescript-eslint/require-await
  public async transfer(
    _participants: Partial<Participant[]>,
    _options: Record<string, unknown>
  ): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }

  public destroy(): void {
    this.qualityMetricsController.destroy();
    this.vertoManager.destroy();
    this.callEventsManager.destroy();
    this.participantsMap.clear();
    super.destroy();
  }
}

// Type alias for public API - use CallSession for full functionality
export type Call = CallSession;
