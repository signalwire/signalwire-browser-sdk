// =============================================================================
// CALL TYPES
// =============================================================================
// This file contains types extracted from Call.ts for better organization.

import type { MediaOptions } from '../../../controllers/RTCPeerConnectionController';
import type { MediaDirections, VideoPosition } from '../../interfaces';
import type { LayoutLayer } from '../../RPCMessages/types/common';
import type { SelfParticipant } from '../Participant';
import type { Observable } from 'rxjs';

// =============================================================================
// CALL STATUS
// =============================================================================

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

export interface CallOptions extends MediaOptions {
  readonly nodeId?: string;
  readonly callId?: string;
  readonly destinationURI?: string;
  readonly initOffer?: string;
  readonly reattach?: boolean;
  readonly callerIdName?: string;
  readonly callerIdNumber?: string;
  readonly calleeIdName?: string;
  readonly calleeIdNumber?: string;
  readonly userVariables?: Record<string, unknown>;
}

// =============================================================================
// CALL STATE INTERFACE
// =============================================================================

// Forward declaration to avoid circular imports
// The actual Participant type should be imported from the implementation file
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
  readonly participants$: Observable<unknown[]>;
  readonly participants: unknown[];
  setMeta(meta: Record<string, unknown>): Promise<void>;
  updateMeta(meta: Record<string, unknown>): Promise<void>;
}

// =============================================================================
// CALL INTERFACE
// =============================================================================

export interface CallInterface extends CallState {
  readonly capabilities$: Observable<string[]>;
  readonly capabilities: string[];
  readonly mediaDirections$: Observable<MediaDirections>;
  readonly mediaDirections: MediaDirections;
  readonly self$: Observable<SelfParticipant>;
  readonly self: SelfParticipant | null;
  readonly destinationURI?: string;
  readonly direction: 'inbound' | 'outbound';
  readonly layouts$: Observable<string[]>;
  readonly layouts: string[];
  readonly layout$: Observable<string>;
  readonly layout?: string;
  readonly layoutLayers$: Observable<LayoutLayer[]>;
  readonly layoutLayers: LayoutLayer[];
  readonly localStream$: Observable<MediaStream>;
  readonly localStream: MediaStream | null;
  readonly remoteStream$: Observable<MediaStream>;
  readonly remoteStream: MediaStream | null;
  readonly rpcPeerConnection: RTCPeerConnection | undefined;
  readonly signalingEvent$: Observable<Record<string, unknown>>;

  hangup(): Promise<void>;
  toggleLock(): Promise<void>;
  toggleRaiseHandPriority(): Promise<void>;
  toggleDenoise(): Promise<void>;
  toggleHold(): Promise<void>;
  setLayout(layout: string, positions: Record<string, VideoPosition>): Promise<void>;
  startRecording(): Promise<void>;
  startStreaming(): Promise<void>;
  transfer(participants: unknown[], options: Record<string, unknown>): Promise<void>;
  toggleIncomingVideo(): Promise<void>;
  toggleIncomingAudio(): Promise<void>;
  accept(): void;
  reject(): void;
}
