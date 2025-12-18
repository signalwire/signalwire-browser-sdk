import { filter, map, merge, takeUntil, tap } from 'rxjs';
import { v4 as uuid } from 'uuid';

import { Destroyable } from '../../behaviors/Destroyable';
import { DependencyContainer } from '../../containers/DependencyContainer';
import { ConferenceCallEventManager } from '../../managers/CallEventsManager';
import { WebRTCVertoManager } from '../../managers/VertoManager';
import { getValueFrom } from '../../utils/getValueFrom';
import { getLogger } from '../../utils/logger';
import { DependencyError, UnimplementedError } from '../errors';
import { Participant, SelfParticipant } from './Participant';
import { filterAs } from '../../operators';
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
import type { ClientSessionManager } from '../../managers/ClientSessionManager';
import type { CallDirection, MediaDirections, VideoPosition } from '../interfaces';
import type { JSONRPCParams } from '../RPCMessages';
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
import type { PendingRPCOptions } from '../utils';
import type { CallStatus, CallOptions, CallInterface } from './types/call.types';
import type { Observable, BehaviorSubject } from 'rxjs';

const logger = getLogger();

export abstract class CallSession extends Destroyable implements CallInterface {
  public readonly address$: Observable<Address> | undefined;
  public readonly id!: string;
  public destinationURI?: string | undefined;
  protected readonly participantsMap = new Map<string, Participant>();
  constructor(
    public clientSession: ClientSessionManager,
    public address: Address,
    public options: CallOptions
  ) {
    super();
    this.id = options.callId ?? uuid();
    this.destinationURI = options.destinationURI;
    this.address$ = DependencyContainer.instance.directoryManager.get$(this.address.id);
  }

  public abstract get capabilities(): string[];

  public abstract get participants(): Participant[];
  public abstract get self(): SelfParticipant | null;
  public abstract get status$(): Observable<CallStatus>;

  public abstract get participants$(): Observable<Participant[]>;
  public abstract get self$(): Observable<SelfParticipant>;
  public abstract get recording$(): Observable<boolean>;
  public abstract get streaming$(): Observable<boolean>;
  // TODO expose the stream and playback data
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
  public abstract get rpcPeerConnection(): RTCPeerConnection | undefined;
  public abstract get signalingEvent$(): Observable<Record<string, unknown>>;

  public get direction(): CallDirection {
    return this.options.initOffer ? 'inbound' : 'outbound';
  }

  public abstract createParticipant(memberId: string): Participant | SelfParticipant;

  abstract toggleLock(): Promise<void>;
  abstract toggleHold(): Promise<void>;
  abstract setLayout(layout: string, positions: Record<string, VideoPosition>): Promise<void>;
  abstract startRecording(): Promise<void>;
  abstract startStreaming(): Promise<void>;
  abstract setMeta(meta: Record<string, unknown>): Promise<void>;
  abstract updateMeta(meta: Record<string, unknown>): Promise<void>;
  abstract toggleDenoise(): Promise<void>;
  abstract accept(): void;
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
  abstract toggleRaiseHandPriority(): Promise<void>;

  public get callerIdName(): string | undefined {
    return this.options.callerIdName;
  }

  public get callerIdNumber(): string | undefined {
    return this.options.callerIdNumber;
  }
  public get calleeIdName(): string | undefined {
    return this.options.calleeIdName;
  }
  public get calleeIdNumber(): string | undefined {
    return this.options.calleeIdNumber;
  }
}
export class WebRTCCallSession extends CallSession {
  private vertoManager: WebRTCVertoManager;
  // in the future(when we have more CallEventManagers) we need a factory method here
  private callEventsManager = new ConferenceCallEventManager(this);
  private _status$: BehaviorSubject<CallStatus>;
  private _accepted$ = this.createReplaySubject<boolean>();
  constructor(
    clientSession: ClientSessionManager,
    public address: Address,
    public options: CallOptions
  ) {
    super(clientSession, address, options);
    this.vertoManager = new WebRTCVertoManager(this, { nodeId: options.nodeId });
    if (options.initOffer) {
      this._status$ = this.createBehaviorSubject<CallStatus>('ringing');
    } else {
      this._status$ = this.createBehaviorSubject<CallStatus>('new');
    }
  }
  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleRaiseHandPriority(): Promise<void> {
    // TODO
    throw new UnimplementedError();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleIncomingVideo(): Promise<void> {
    throw new Error('Method not implemented.');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async toggleIncomingAudio(): Promise<void> {
    throw new Error('Method not implemented.');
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
  // eslint-disable-next-line @typescript-eslint/require-await, unused-imports/no-unused-vars
  async setMeta(meta: Record<string, unknown>): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }
  // eslint-disable-next-line @typescript-eslint/require-await, unused-imports/no-unused-vars
  async updateMeta(meta: Record<string, unknown>): Promise<void> {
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
  public createParticipant(memberId: string): Participant | SelfParticipant {
    if (memberId === this.vertoManager.selfId) {
      const selfParticipant = new SelfParticipant(memberId, this, this.vertoManager);
      return selfParticipant;
    }
    return new Participant(memberId, this);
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

  public get rpcPeerConnection(): RTCPeerConnection | undefined {
    return this.vertoManager.mainPeerConnection.peerConnection;
  }
  public get signalingEvent$(): Observable<Record<string, unknown>> {
    return this.callEvent$.pipe(map((event) => JSON.parse(JSON.stringify(event))));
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
    return this.vertoManager.bye();
  }

  public accept(): void {
    this._accepted$.next(true);
  }

  public reject(): void {
    this._accepted$.next(false);
  }

  public get accepted$(): Observable<boolean> {
    return this._accepted$.asObservable();
  }

  async setLayout(layout: string, positions: Record<string, VideoPosition>): Promise<void> {
    if (!this.layouts.includes(layout)) {
      // TODO create type for setLayout error
      throw new Error(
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
    // eslint-disable-next-line unused-imports/no-unused-vars
    participants: Partial<Participant[]>,
    // eslint-disable-next-line unused-imports/no-unused-vars
    options: Record<string, unknown>
  ): Promise<void> {
    // NEEDS backend implementation
    throw new UnimplementedError();
  }

  public destroy(): void {
    // TODO: destroy vertoManager and callEventsManager properly
    this.vertoManager.destroy();
    this.callEventsManager.destroy();
    this.participantsMap.clear();
    super.destroy();
  }
}

// Type alias for public API - use CallSession for full functionality
export type Call = CallSession;
