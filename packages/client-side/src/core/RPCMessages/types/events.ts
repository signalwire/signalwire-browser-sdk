// =============================================================================
// SIGNALWIRE EVENT TYPES
// =============================================================================
// This file contains all SignalWire event-related types including event
// payloads, event requests, and event metadata wrappers.

import type { EventChannel, ExtractParams, JSONRPCRequest } from './base';
import type { ConversationDetails, Layout, Member, MemberTalkingInfo, RoomSession } from './common';
import type { VertoAnswerParams, VertoMediaParamsParams, VertoPingParams } from './verto';
import type {
  CallConnectStates,
  CallDevice,
  CallDirection,
  CallPlayState,
  SignalingCallStates
} from '../../interfaces';

// =============================================================================
// SIGNALWIRE EVENT DATA INTERFACES (Inner event payloads)
// =============================================================================

export interface SignalwireAuthorizationStatePayload {
  authorization_state: string;
}

export interface WebrtcMessagePayload {
  jsonrpc: '2.0';
  id: number;
  method: string;
  params: VertoAnswerParams | VertoMediaParamsParams | VertoPingParams;
}

export interface CallJoinedPayload {
  room_session: RoomSession;
  room_id: string;
  room_session_id: string;
  call_id: string;
  member_id: string;
  capabilities: string[];
  origin_call_id: string;
}

export interface CallLeftPayload {
  room_session: RoomSession;
  room_id: string;
  room_session_id: string;
  call_id: string;
  member_id: string;
  origin_call_id: string;
  reason: string;
}

export interface MemberUpdatedPayload {
  member: Member;
  room_id: string;
  room_session_id: string;
}

export interface MemberJoinedPayload {
  member: Member;
  room_id: string;
  room_session_id: string;
}

export interface MemberLeftPayload {
  member: Member;
  room_id: string;
  room_session_id: string;
  reason: string;
}

export interface MemberTalkingPayload {
  member: MemberTalkingInfo;
  room_id: string;
  room_session_id: string;
}

export interface LayoutChangedPayload {
  room_id: string;
  room_session_id: string;
  layout: Layout;
}

export interface CallUpdatedPayload {
  room_session: RoomSession;
  room_id: string;
  room_session_id: string;
}

export interface CallStatePayload {
  call_id: string;
  node_id: string;
  segment_id: string;
  call_state: SignalingCallStates;
  direction: CallDirection;
  device: CallDevice;
  start_time: number;
  answer_time: number;
  end_time: number;
  room_session_id: string;
}

export interface CallPlayPayload {
  control_id: string;
  call_id: string;
  node_id: string;
  state: CallPlayState;
  room_session_id: string;
}

export interface CallConnectPayload {
  connect_state: CallConnectStates;
  call_id: string;
  node_id: string;
  segment_id: string;
  room_session_id: string;
  peer?: {
    call_id: string;
    node_id: string;
    device: CallDevice;
  };
}

export interface ConversationMessagePayload {
  id: string;
  type: string;
  subtype: string;
  kind: string;
  hidden: boolean;
  group_id: string;
  from_fabric_address_id: string;
  ts: number;
  metadata: Record<string, unknown>;
  details: ConversationDetails;
  text: string | null;
  conversation_name: string;
  user_name: string;
}

export type ConversationMessageUpdatedPayload = ConversationMessagePayload;

// =============================================================================
// SIGNALWIRE EVENT REQUEST INTERFACES
// =============================================================================

export interface SignalwireEventRequestBase<TPayload = unknown> {
  jsonrpc: '2.0';
  id: string;
  method: 'signalwire.event';
  params: {
    event_type: string;
    event_channel?: EventChannel;
    timestamp?: number | string;
    project_id?: string;
    node_id?: string;
    is_author?: boolean;
    params: TPayload;
  };
}

export interface SignalwireAuthorizationStateRequest
  extends SignalwireEventRequestBase<SignalwireAuthorizationStatePayload> {
  params: {
    event_type: 'signalwire.authorization.state';
    params: SignalwireAuthorizationStatePayload;
  };
}

export interface WebrtcMessageRequest extends SignalwireEventRequestBase<WebrtcMessagePayload> {
  params: {
    event_type: 'webrtc.message';
    event_channel: string;
    timestamp: number;
    project_id: string;
    node_id: string;
    params: WebrtcMessagePayload;
  };
}

export interface CallJoinedRequest extends SignalwireEventRequestBase<CallJoinedPayload> {
  params: {
    event_type: 'call.joined';
    event_channel: string;
    timestamp: number;
    params: CallJoinedPayload;
  };
}

export interface CallLeftRequest extends SignalwireEventRequestBase<CallLeftPayload> {
  params: {
    event_type: 'call.left';
    event_channel: string;
    timestamp: number;
    params: CallLeftPayload;
  };
}

export interface CallUpdatedRequest extends SignalwireEventRequestBase<CallUpdatedPayload> {
  params: {
    event_type: 'call.updated';
    event_channel: string;
    timestamp: number;
    params: CallUpdatedPayload;
  };
}

export interface CallStateRequest extends SignalwireEventRequestBase<CallStatePayload> {
  params: {
    event_type: 'call.state';
    event_channel: string;
    timestamp: number;
    params: CallStatePayload;
  };
}

export interface CallPlayRequest extends SignalwireEventRequestBase<CallPlayPayload> {
  params: {
    event_type: 'call.play';
    event_channel: string;
    timestamp: number;
    params: CallPlayPayload;
  };
}

export interface CallConnectRequest extends SignalwireEventRequestBase<CallConnectPayload> {
  params: {
    event_type: 'call.connect';
    event_channel: string;
    timestamp: number;
    params: CallConnectPayload;
  };
}

export interface MemberUpdatedRequest extends SignalwireEventRequestBase<MemberUpdatedPayload> {
  params: {
    event_type: 'member.updated';
    event_channel: EventChannel;
    timestamp: number;
    params: MemberUpdatedPayload;
  };
}

export interface MemberJoinedRequest extends SignalwireEventRequestBase<MemberJoinedPayload> {
  params: {
    event_type: 'member.joined';
    event_channel: EventChannel;
    timestamp: number;
    params: MemberJoinedPayload;
  };
}

export interface MemberLeftRequest extends SignalwireEventRequestBase<MemberLeftPayload> {
  params: {
    event_type: 'member.left';
    event_channel: EventChannel;
    timestamp: number;
    params: MemberLeftPayload;
  };
}

export interface MemberTalkingRequest extends SignalwireEventRequestBase<MemberTalkingPayload> {
  params: {
    event_type: 'member.talking';
    event_channel: EventChannel;
    timestamp: number;
    params: MemberTalkingPayload;
  };
}

export interface LayoutChangedRequest extends SignalwireEventRequestBase<LayoutChangedPayload> {
  params: {
    event_type: 'layout.changed';
    event_channel: EventChannel;
    timestamp: number;
    params: LayoutChangedPayload;
  };
}

export interface ConversationMessageRequest
  extends SignalwireEventRequestBase<ConversationMessagePayload> {
  params: {
    event_type: 'conversation.message';
    event_channel: string;
    timestamp: string;
    is_author: boolean;
    params: ConversationMessagePayload;
  };
}

export interface ConversationMessageUpdatedRequest
  extends SignalwireEventRequestBase<ConversationMessageUpdatedPayload> {
  params: {
    event_type: 'conversation.message.updated';
    event_channel: string;
    timestamp: string;
    is_author: boolean;
    params: ConversationMessageUpdatedPayload;
  };
}

export type SignalwireCallRequest =
  | WebrtcMessageRequest
  | CallJoinedRequest
  | CallLeftRequest
  | CallUpdatedRequest
  | CallStateRequest
  | CallPlayRequest
  | CallConnectRequest
  | MemberUpdatedRequest
  | MemberJoinedRequest
  | MemberLeftRequest
  | MemberTalkingRequest
  | LayoutChangedRequest
  | ConversationMessageRequest
  | ConversationMessageUpdatedRequest;

export type SignalwireRequest = SignalwireAuthorizationStateRequest | SignalwireCallRequest;

// =============================================================================
// PING REQUEST (used by both client and server)
// =============================================================================

export interface SignalwirePingParams {
  timestamp: number;
}

export interface SignalwirePingRequest extends JSONRPCRequest<SignalwirePingParams> {
  method: 'signalwire.ping';
  params: SignalwirePingParams;
}

// =============================================================================
// EXTRACTED TYPE ALIASES (Event Metadata and Event Payloads)
// =============================================================================

export type SignalwireMetadata = SignalwireRequest['params'];

export type SignalwireCallMetadata =
  | ExtractParams<WebrtcMessageRequest>
  | ExtractParams<CallJoinedRequest>
  | ExtractParams<CallLeftRequest>
  | ExtractParams<CallUpdatedRequest>
  | ExtractParams<CallStateRequest>
  | ExtractParams<CallPlayRequest>
  | ExtractParams<CallConnectRequest>
  | ExtractParams<MemberUpdatedRequest>
  | ExtractParams<MemberJoinedRequest>
  | ExtractParams<MemberLeftRequest>
  | ExtractParams<MemberTalkingRequest>
  | ExtractParams<LayoutChangedRequest>
  | ExtractParams<ConversationMessageRequest>
  | ExtractParams<ConversationMessageUpdatedRequest>;

export type SignalwireInnerPayload =
  | SignalwireAuthorizationStatePayload
  | WebrtcMessagePayload
  | CallJoinedPayload
  | CallLeftPayload
  | CallUpdatedPayload
  | CallStatePayload
  | CallPlayPayload
  | CallConnectPayload
  | MemberUpdatedPayload
  | MemberJoinedPayload
  | MemberLeftPayload
  | MemberTalkingPayload
  | LayoutChangedPayload
  | ConversationMessagePayload;

// =============================================================================
// EVENT TYPE MAPPING
// =============================================================================

/**
 * Maps event_type strings to their corresponding inner params types.
 */
export interface EventTypeToData {
  'signalwire.authorization.state': SignalwireAuthorizationStatePayload;
  'webrtc.message': WebrtcMessagePayload;
  'call.joined': CallJoinedPayload;
  'call.left': CallLeftPayload;
  'call.updated': CallUpdatedPayload;
  'call.state': CallStatePayload;
  'call.play': CallPlayPayload;
  'call.connect': CallConnectPayload;
  'member.updated': MemberUpdatedPayload;
  'member.joined': MemberJoinedPayload;
  'member.left': MemberLeftPayload;
  'member.talking': MemberTalkingPayload;
  'layout.changed': LayoutChangedPayload;
  'conversation.message': ConversationMessagePayload;
  'conversation.message.updated': ConversationMessageUpdatedPayload;
}
