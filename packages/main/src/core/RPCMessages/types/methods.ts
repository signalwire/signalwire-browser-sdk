// =============================================================================
// CLIENT/SERVER METHOD TYPES
// =============================================================================
// This file contains types for client requests, server responses, and
// method-specific params and results.

import type { JSONRPCRequest, JSONRPCResponse, ExtractResult } from './base';
import type { Authentication, AuthorizationInfo, IceServer, MemberTarget, Version } from './common';
import type { SignalwirePingParams, SignalwirePingRequest, SignalwireRequest } from './events';
import type { EmptyResult, VertoMethodMessage, WebrtcVertoResult } from './verto';

// =============================================================================
// RESULT INTERFACES
// =============================================================================

export interface SignalwireConnectResult {
  identity: string;
  authorization: AuthorizationInfo;
  protocol: string;
  ice_servers: IceServer[];
}

export interface SignalwirePingResult {
  timestamp: number;
}

export interface CallLayoutListResult {
  layouts: string[];
  code: string;
  message: string;
}

export interface CallMuteResult {
  code: string;
  message: string;
}

// =============================================================================
// CLIENT REQUEST PARAMS INTERFACES
// =============================================================================

export interface SignalwireConnectParams {
  version: Version;
  event_acks: boolean;
  agent: string;
  authentication: Authentication;
  protocol?: string;
  authorization_state?: string;
}

export interface WebrtcVertoParams<TVertoMessage = VertoMethodMessage> {
  message: TVertoMessage;
  callID: string;
  node_id: string;
  subscribe?: string[];
  [key: string]: unknown;
}

export interface CallTargetParams {
  self: MemberTarget;
  target: MemberTarget;
}

export interface CallMuteParams extends CallTargetParams {
  channels: ('audio' | 'video')[];
}

// =============================================================================
// CLIENT REQUEST INTERFACES
// =============================================================================

export interface SignalwireConnectRequest extends JSONRPCRequest<SignalwireConnectParams> {
  method: 'signalwire.connect';
  params: SignalwireConnectParams;
}

export interface WebrtcVertoRequest<TVertoMessage = VertoMethodMessage> extends JSONRPCRequest<
  WebrtcVertoParams<TVertoMessage>
> {
  method: 'webrtc.verto';
  params: WebrtcVertoParams<TVertoMessage>;
}

export interface CallLayoutListRequest extends JSONRPCRequest<CallTargetParams> {
  method: 'call.layout.list';
  params: CallTargetParams;
}

export interface CallMuteRequest extends JSONRPCRequest<CallMuteParams> {
  method: 'call.mute';
  params: CallMuteParams;
}

// =============================================================================
// RESPONSE INTERFACES
// =============================================================================

export interface SignalwireConnectResponse extends JSONRPCResponse<SignalwireConnectResult> {
  result: SignalwireConnectResult;
}

export interface SignalwirePingResponse extends JSONRPCResponse<SignalwirePingResult> {
  result: SignalwirePingResult;
}

export interface WebrtcVertoResponse extends JSONRPCResponse<WebrtcVertoResult> {
  result: WebrtcVertoResult;
}

export interface CallLayoutListResponse extends JSONRPCResponse<CallLayoutListResult> {
  result: CallLayoutListResult;
}

export interface CallMuteResponse extends JSONRPCResponse<CallMuteResult> {
  result: CallMuteResult;
}

export interface EmptyResponse extends JSONRPCResponse<EmptyResult> {
  result: EmptyResult;
}

// =============================================================================
// UNION TYPES
// =============================================================================

export type ClientRequest =
  | SignalwireConnectRequest
  | WebrtcVertoRequest
  | CallLayoutListRequest
  | CallMuteRequest;

export type ServerRequest = SignalwirePingRequest | SignalwireRequest;

export type ServerResponse =
  | SignalwireConnectResponse
  | SignalwirePingResponse
  | WebrtcVertoResponse
  | CallLayoutListResponse
  | CallMuteResponse
  | EmptyResponse;

// =============================================================================
// EXTRACTED RESULT TYPE ALIASES
// =============================================================================

export type ServerResponseResult =
  | ExtractResult<SignalwireConnectResponse>
  | ExtractResult<SignalwirePingResponse>
  | ExtractResult<WebrtcVertoResponse>
  | ExtractResult<CallLayoutListResponse>
  | ExtractResult<CallMuteResponse>
  | ExtractResult<EmptyResponse>;

// =============================================================================
// METHOD TYPE MAPPING
// =============================================================================

/**
 * Maps method strings to their corresponding request params types.
 */
export interface MethodToParams {
  'signalwire.connect': SignalwireConnectParams;
  'signalwire.ping': SignalwirePingParams;
  'webrtc.verto': WebrtcVertoParams;
  'call.layout.list': CallTargetParams;
  'call.mute': CallMuteParams;
}

/**
 * Maps method strings to their corresponding result types.
 */
export interface MethodToResult {
  'signalwire.connect': SignalwireConnectResult;
  'signalwire.ping': SignalwirePingResult;
  'webrtc.verto': WebrtcVertoResult;
  'call.layout.list': CallLayoutListResult;
  'call.mute': CallMuteResult;
}
