// =============================================================================
// VERTO PROTOCOL TYPES
// =============================================================================
// This file contains all Verto protocol-specific types including method
// messages, params, and results used for WebRTC signaling.

import type { JSONRPCResponse } from './base';
import type { DialogParams, MediaParams, PartialDialogParams } from './common';

// =============================================================================
// RESULT INTERFACES
// =============================================================================

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface EmptyResult {}

export interface VertoInviteResult {
  message: string;
  callID: string;
  memberID: string;
}

export interface VertoByeResult {
  callID: string;
  message: string;
  causeCode: number;
  cause: string;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface VertoAnswerAckResult {}

export type VertoMethodResult =
  | VertoInviteResult
  | VertoByeResult
  | VertoAnswerAckResult
  | EmptyResult;

export interface WebrtcVertoResult {
  node_id: string;
  code: string;
  result: VertoMethodResult | JSONRPCResponse<VertoMethodResult>;
}

// =============================================================================
// VERTO METHOD MESSAGE INTERFACES (Nested inside webrtc.message events)
// =============================================================================

export interface VertoMethodMessage<TParams = unknown> {
  jsonrpc: '2.0';
  id: number | string;
  method: string;
  params?: TParams;
  result?: unknown;
}

export interface VertoAnswerParams {
  callID: string;
  sdp: string;
}

export interface VertoMediaParamsParams {
  callID: string;
  mediaParams: MediaParams;
}

export interface VertoPingParams {
  callID: string;
  dialogParams: PartialDialogParams;
}

export interface VertoPongParams {
  callID: string;
  dialogParams: PartialDialogParams;
}

export interface VertoInviteParams {
  dialogParams?: DialogParams;
  sdp: string;
  callID: string;
  caller_id_name: string;
  caller_id_number: string;
  callee_id_name: string;
  callee_id_number: string;
  display_direction: string;
}

export type VertoByeCause = 'NORMAL_CLEARING' | 'USER_BUSY' | 'MEDIA_TIMEOUT';

export interface VertoByeParams {
  callID: string;
  causeCode: number | string;
  cause: VertoByeCause;
}

export interface VertoAttachParams {
  callID: string;
  callee_id_number: string;
  callee_id_name: string;
  caller_id_number: string;
  caller_id_name: string;
}

export interface VertoAnswerResultParams {
  method: 'verto.answer';
}

// Specific Verto Messages
export interface VertoAnswerMessage extends VertoMethodMessage<VertoAnswerParams> {
  method: 'verto.answer';
  params: VertoAnswerParams;
}

export interface VertoMediaParamsMessage extends VertoMethodMessage<VertoMediaParamsParams> {
  method: 'verto.mediaParams';
  params: VertoMediaParamsParams;
}

export interface VertoPingMessage extends VertoMethodMessage<VertoPingParams> {
  method: 'verto.ping';
  params: VertoPingParams;
}

export interface VertoPongMessage extends VertoMethodMessage<VertoPongParams> {
  method: 'verto.pong';
  params: VertoPongParams;
}

export interface VertoInviteMessage extends VertoMethodMessage<VertoInviteParams> {
  method: 'verto.invite';
  params: VertoInviteParams;
}

export interface VertoByeMessage extends VertoMethodMessage<VertoByeParams> {
  method: 'verto.bye';
  params: VertoByeParams;
}

export interface VertoAttachMessage extends VertoMethodMessage<VertoAttachParams> {
  method: 'verto.attach';
  params: VertoAttachParams;
}

export interface VertoAnswerResultMessage extends VertoMethodMessage {
  result: VertoAnswerResultParams;
}

export type InboundVertoMessage =
  | VertoAnswerMessage
  | VertoMediaParamsMessage
  | VertoPingMessage
  | VertoByeMessage;

export type OutboundVertoMessage =
  | VertoInviteMessage
  | VertoByeMessage
  | VertoPongMessage
  | VertoAnswerResultMessage;

// =============================================================================
// VERTO METHOD TYPE MAPPING
// =============================================================================

/**
 * Maps verto method strings to their corresponding params types.
 */
export interface VertoMethodToParams {
  'verto.answer': VertoAnswerParams;
  'verto.mediaParams': VertoMediaParamsParams;
  'verto.ping': VertoPingParams;
  'verto.pong': VertoPongParams;
  'verto.invite': VertoInviteParams;
  'verto.bye': VertoByeParams;
}
