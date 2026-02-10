// =============================================================================
// CALL TYPES
// =============================================================================
// This file contains types extracted from Call.ts for better organization.

import type { JSONRPCRequest, JSONRPCResponse } from '../../RPCMessages/types/base';
import type { LayoutLayer } from '../../RPCMessages/types/common';
import type {
  CallStatePayload,
  CallUpdatedPayload,
  LayoutChangedPayload,
  MemberJoinedPayload,
  MemberLeftPayload,
  MemberTalkingPayload,
  MemberUpdatedPayload
} from '../../RPCMessages/types/events';
import type { VideoPosition } from '../../types/call.types';
import type { MediaOptions, MediaDirections } from '../../types/media.types';
import type { PendingRPCOptions } from '../../utils';
import type { Participant, SelfParticipant } from '../Participant';
import type { Observable } from 'rxjs';

// =============================================================================
// PARTICIPANT INTERFACES (minimal interfaces for Call interface)
// =============================================================================

/**
 * Base participant interface for call participants
 * Defines the minimal contract for participant objects exposed by Call
 */
export interface CallParticipant {
  readonly id: string;
  readonly name$: Observable<string>;
  readonly name?: string;
  readonly type$: Observable<string>;
  readonly audioMuted$: Observable<boolean>;
  readonly audioMuted?: boolean;
  readonly videoMuted$: Observable<boolean>;
  readonly videoMuted?: boolean;
  readonly visible$: Observable<boolean>;
  readonly deaf$: Observable<boolean>;
  readonly handraised$: Observable<boolean>;
  readonly isTalking$: Observable<boolean>;
  readonly position$: Observable<LayoutLayer | undefined>;
}

/**
 * Self participant interface with control methods
 * Extends CallParticipant with methods for controlling the local participant
 */
export interface CallSelfParticipant extends CallParticipant {
  readonly screenShareStatus?: string;
  readonly deaf?: boolean;
  readonly handraised?: boolean;
  readonly echoCancellation?: boolean;
  readonly autoGain?: boolean;
  readonly noiseSuppression?: boolean;

  // Observable state
  readonly inputVolume$: Observable<number>;
  readonly outputVolume$: Observable<number>;
  readonly inputSensitivity$: Observable<number>;
  readonly echoCancellation$: Observable<boolean>;
  readonly autoGain$: Observable<boolean>;
  readonly noiseSuppression$: Observable<boolean>;

  // Control methods (matching Participant class)
  toggleMute(): Promise<void>;
  toggleMuteVideo(): Promise<void>;
  toggleDeaf(): Promise<void>;
  toggleHandraise(): Promise<void>;
  toggleEchoCancellation(): Promise<void>;
  toggleAudioInputAutoGain(): Promise<void>;
  toggleNoiseSuppression(): Promise<void>;
  setAudioInputVolume(volume: number): Promise<void>;
  setAudioOutputVolume(volume: number): Promise<void>;
  setAudioInputSensitivity(sensitivity: number): Promise<void>;
  startScreenShare(): Promise<void>;
  stopScreenShare(): Promise<void>;
  selectAudioInputDevice(device: MediaDeviceInfo): void;
  selectVideoInputDevice(device: MediaDeviceInfo): void;
  remove(): Promise<void>;
  end(): Promise<void>;
}

// =============================================================================
// ADDRESS INTERFACE (minimal interface for Call interface)
// =============================================================================

/**
 * Minimal interface for a collection with pagination
 */
export interface CallTextMessageCollection {
  readonly values$: Observable<unknown[]>;
  readonly hasMore$: Observable<boolean>;
  loadMore(): void;
}

/**
 * Minimal address interface for call context
 * Avoids circular dependency with full Address class
 */
export interface CallAddress {
  readonly id: string;
  readonly displayName?: string;
  readonly type?: string;
  sendText(text: string): Promise<void>;
  readonly textMessages$: Observable<CallTextMessageCollection | undefined>;
}

// =============================================================================
// CALL STATUS
// =============================================================================

/** Lifecycle status of a call. */
export type CallStatus =
  | 'new'
  | 'trying'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'disconnecting'
  | 'disconnected'
  | 'failed'
  | 'destroyed';

// =============================================================================
// CALL OPTIONS
// =============================================================================

/** Configuration options for creating a call. */
export interface CallOptions extends MediaOptions {
  /** Target server node ID. */
  readonly nodeId?: string;
  /** Pre-assigned call ID (used for reattach). */
  readonly callId?: string;
  /** Destination URI. */
  readonly to?: string;
  /** SDP offer for inbound calls. */
  readonly initOffer?: string;
  /** Whether this call is being reattached after reconnect. */
  readonly reattach?: boolean;
  /** Display name of the caller. */
  readonly fromName?: string;
  /** Address URI of the caller. */
  readonly from?: string;
  /** Display name of the callee. */
  readonly toName?: string;
  /** Direction hint for display purposes. */
  readonly displayDirection?: string;
  /** Custom user variables sent with the call invite. */
  readonly userVariables?: Record<string, unknown>;
}

// =============================================================================
// CALL STATE INTERFACE
// =============================================================================

/** Observable state of a call (status, recording, participants, etc.). */
export interface CallState {
  readonly id: string;
  readonly status$: Observable<CallStatus>;
  readonly status: CallStatus;
  readonly recording$: Observable<boolean>;
  readonly recording: boolean;
  readonly streaming$: Observable<boolean>;
  readonly streaming: boolean;
  readonly raiseHandPriority$: Observable<boolean>;
  readonly raiseHandPriority: boolean;
  readonly locked$: Observable<boolean>;
  readonly locked: boolean;
  readonly meta$: Observable<Record<string, unknown>>;
  readonly meta: Record<string, unknown>;
  readonly participants$: Observable<CallParticipant[]>;
  readonly participants: CallParticipant[];
  setMeta(meta: Record<string, unknown>): Promise<void>;
  updateMeta(meta: Record<string, unknown>): Promise<void>;
}

// =============================================================================
// CALL INTERFACE
// =============================================================================

/**
 * Public interface for an active WebRTC call.
 *
 * Provides access to media streams, participants, layout, signaling events,
 * and control actions (hangup, mute, transfer, etc.).
 */
export interface Call extends CallState {
  readonly capabilities$: Observable<string[]>;
  readonly capabilities: string[];
  readonly mediaDirections$: Observable<MediaDirections>;
  readonly mediaDirections: MediaDirections;
  readonly self$: Observable<CallSelfParticipant | null>;
  readonly self: CallSelfParticipant | null;
  readonly to?: string;
  readonly direction: 'inbound' | 'outbound';
  readonly layouts$: Observable<string[]>;
  readonly layouts: string[];
  readonly layout$: Observable<string>;
  readonly layout?: string;
  readonly layoutLayers$: Observable<LayoutLayer[]>;
  readonly layoutLayers: LayoutLayer[];
  readonly localStream$: Observable<MediaStream | null>;
  readonly localStream: MediaStream | null;
  readonly remoteStream$: Observable<MediaStream | null>;
  readonly remoteStream: MediaStream | null;
  readonly rtcPeerConnection: RTCPeerConnection | undefined;
  readonly signalingEvent$: Observable<Record<string, unknown>>;
  readonly address?: CallAddress;
  readonly address$: Observable<CallAddress | undefined>;

  hangup(): Promise<void>;
  toggleLock(): Promise<void>;
  toggleRaiseHandPriority(): Promise<void>;
  toggleDenoise(): Promise<void>;
  toggleHold(): Promise<void>;
  setLayout(layout: string, positions: Record<string, VideoPosition>): Promise<void>;
  startRecording(): Promise<void>;
  startStreaming(): Promise<void>;
  transfer(participants: CallParticipant[], options: Record<string, unknown>): Promise<void>;
  toggleIncomingVideo(): Promise<void>;
  toggleIncomingAudio(): Promise<void>;
  answer(): void;
  reject(): void;
  sendDigits(digits: string): Promise<void>;
  executeMethod<T extends JSONRPCResponse = JSONRPCResponse>(
    target: string,
    method: string,
    args: Record<string, unknown>
  ): Promise<T>;
}

// =============================================================================
// CALL MANAGER INTERFACE
// =============================================================================

/**
 * Extended Call interface with internal management capabilities
 * Provides access to lower-level call operations, event streams, and session management
 */
export interface CallManager extends Call {
  // Session and configuration
  readonly options: CallOptions;
  readonly fromName?: string;
  readonly from?: string;
  readonly toName?: string;

  // Identity observables
  readonly selfId$: Observable<string | null>;
  readonly selfId: string | null;
  readonly nodeId$: Observable<string | null>;
  readonly nodeId: string | null;

  // Inbound call handling
  readonly answered$: Observable<boolean>;

  // Event streams for call lifecycle
  readonly callUpdated$: Observable<CallUpdatedPayload>;
  readonly memberJoined$: Observable<MemberJoinedPayload>;
  readonly memberLeft$: Observable<MemberLeftPayload>;
  readonly memberUpdated$: Observable<MemberUpdatedPayload>;
  readonly memberTalking$: Observable<MemberTalkingPayload>;
  readonly callStates$: Observable<CallStatePayload>;
  readonly layoutUpdates$: Observable<LayoutChangedPayload>;

  // Raw event streams
  readonly callEvent$: Observable<unknown>;

  // Internal call management
  addCallId(callId: string): void;
  /** @internal */
  createParticipant(memberId: string, selfId?: string | null): Participant | SelfParticipant;
  execute<T extends JSONRPCResponse = JSONRPCResponse>(
    request: JSONRPCRequest,
    options?: PendingRPCOptions
  ): Promise<T>;
  destroy(): void;
}
