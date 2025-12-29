import type { Address } from './model';
import type { EntityCollectionTransformed } from '../behaviors/Collection';
import type { ConversationDetails } from './RPCMessages/types/common';
import type { URL as NodeURL } from 'node:url';
import type { Observable } from 'rxjs';

/**
 * Recursively expands complex intersection types and mapped types into
 * a flat, readable structure for better IDE visualization.
 *
 * @example
 * type Complex = { a: string } & { b: number } & { nested: { c: boolean } };
 * type Expanded = Prettify<Complex>;
 * // Result: { a: string; b: number; nested: { c: boolean } }
 */
export type Prettify<T> = T extends (...args: infer Args) => infer Return
  ? (...args: Prettify<Args>) => Prettify<Return>
  : T extends (infer Item)[]
    ? Prettify<Item>[]
    : T extends object
      ? { [K in keyof T]: Prettify<T[K]> }
      : T;

export type RTCPeerConnectionType = 'offer' | 'answer';
export type RTCPeerConnectionPropose = 'main' | 'screenshare' | 'additional-device';
export type CallConnectStates = 'connecting' | 'connected';
export type SignalingCallStates = 'created' | 'ringing' | 'answered' | 'ending' | 'ended';
export type CallDirection = 'inbound' | 'outbound';
export type CallPlayState = 'playing' | 'paused' | 'finished';

interface CallDeviceCommonParams {
  headers?: unknown[];
}

export interface AddressHistory {
  id: string;
  kind: string;
  status: string;
  started: number;
  ended?: number;
  fromAddress$: Observable<Address>;
  // TODO: Define the structure of address history here
}

export type AddressHistoryCollection = EntityCollectionTransformed<
  GetConversationMessageResponse,
  AddressHistory
>;

export interface TextMessage {
  id: string;
  fromAddress$: Observable<Address>;
  created: number;
  text: string;
}

export type TextMessageCollection = EntityCollectionTransformed<
  GetConversationMessageResponse,
  TextMessage
>;

export interface CallDeviceWebRTCOrSIPParams extends CallDeviceCommonParams {
  from: string;
  to: string;
}

export interface CallDevicePhoneParams extends CallDeviceCommonParams {
  from_number: string;

  to_number: string;
}

export interface CallDeviceWebRTCOrSIP {
  type: 'webrtc' | 'sip';
  params: CallDeviceWebRTCOrSIPParams;
}

export interface CallDevicePhone {
  type: 'phone';
  params: CallDevicePhoneParams;
}

export type CallDevice = CallDeviceWebRTCOrSIP | CallDevicePhone;

export interface JSONSerializable {
  [key: string]:
    | JSONSerializable
    | string
    | number
    | boolean
    | null
    | undefined
    | JSONSerializable[];
}

/**
 * HTTP methods supported by the HTTPRequest interface
 */
export type HTTPMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';

/**
 * HTTP headers as key-value pairs
 */
export type HTTPHeaders = Record<string, string>;

/**
 * Represents an HTTP request with all necessary properties for making
 * REST API calls. Compatible with both browser fetch and Node.js http modules.
 */
export interface HTTPRequest {
  /** HTTP method to use for the request */
  method: HTTPMethod;
  /** Target URL for the request */
  url: string | URL;
  /** Optional HTTP headers */
  headers?: HTTPHeaders;
  /** Optional request body (supports various types for flexibility) */
  body?: string | Blob | ArrayBuffer | FormData | URLSearchParams | ReadableStream | null;
  /** Optional AbortSignal for request cancellation */
  signal?: AbortSignal;
  /** Optional timeout in milliseconds */
  timeout?: number;
}

type HttpBody = string | Blob | ArrayBuffer | ReadableStream | null;
/**
 * Represents an HTTP response with status, headers, and body.
 * Compatible with both browser Response and Node.js http.IncomingMessage.
 */
export interface HTTPResponse<T extends HttpBody = string> {
  /** HTTP status code (e.g., 200, 404, 500) */
  status: number;
  /** HTTP status text (e.g., "OK", "Not Found") */
  statusText: string;
  /** Response headers */
  headers: HTTPHeaders;
  /** Response body (flexible type to support various response formats) */
  body?: T;
  /** Convenience property: true if status is 200-299 */
  ok: boolean;
  /** Final URL after any redirects */
  url: string;
}

export type Capability =
  // Self
  | 'self'
  | 'self.mute'
  | 'self.mute.audio'
  | 'self.mute.audio.on'
  | 'self.mute.audio.off'
  | 'self.mute.video'
  | 'self.mute.video.on'
  | 'self.mute.video.off'
  | 'self.deaf'
  | 'self.deaf.on'
  | 'self.deaf.off'
  | 'self.microphone'
  | 'self.microphone.volume.set'
  | 'self.microphone.sensitivity.set'
  | 'self.speaker'
  | 'self.speaker.volume.set'
  | 'self.position.set'
  | 'self.meta'
  | 'self.audioflags.set'

  // Member
  | 'member'
  | 'member.mute'
  | 'member.mute.audio'
  | 'member.mute.audio.on'
  | 'member.mute.audio.off'
  | 'member.mute.video'
  | 'member.mute.video.on'
  | 'member.mute.video.off'
  | 'member.deaf'
  | 'member.deaf.on'
  | 'member.deaf.off'
  | 'member.microphone'
  | 'member.microphone.volume.set'
  | 'member.microphone.sensitivity.set'
  | 'member.speaker'
  | 'member.speaker.volume.set'
  | 'member.position.set'
  | 'member.meta'
  | 'member.audioflags.set'

  // Layout
  | 'layout'
  | 'layout.set'

  // Digit
  | 'digit'
  | 'digit.send'

  // Vmuted
  | 'vmuted'
  | 'vmuted.hide'
  | 'vmuted.hide.on'
  | 'vmuted.hide.off'

  // Lock
  | 'lock'
  | 'lock.on'
  | 'lock.off'

  // Device & Screenshare
  | 'device'
  | 'screenshare'

  // End
  | 'end';

export type VideoPosition =
  | 'auto'
  | `reserved-${number}`
  | `standard-${number}`
  | 'off-canvas'
  | 'playback'
  | 'full-screen';

export type VertoMethod =
  | 'verto.invite'
  | 'verto.attach'
  | 'verto.answer'
  | 'verto.info'
  | 'verto.display'
  | 'verto.media'
  | 'verto.event'
  | 'verto.bye'
  | 'verto.punt'
  | 'verto.broadcast'
  | 'verto.subscribe'
  | 'verto.unsubscribe'
  | 'verto.clientReady'
  | 'verto.modify'
  | 'verto.mediaParams'
  | 'verto.prompt'
  | 'jsapi'
  | 'verto.stats'
  | 'verto.ping'
  | 'verto.pong'
  | 'verto.announce';

export interface WebSocketClient {
  addEventListener: WebSocket['addEventListener'];
  removeEventListener: WebSocket['removeEventListener'];
  send: WebSocket['send'];
  close: WebSocket['close'];
  readyState: WebSocket['readyState'];
}

export interface NodeSocketClient extends WebSocketClient {
  addEventListener(
    method: 'open' | 'close' | 'error' | 'message',
    cb: (event: unknown) => void,
    options?: unknown
  ): void;
  removeEventListener(
    method: 'open' | 'close' | 'error' | 'message',
    cb: (event: unknown) => void
  ): void;
  send(data: unknown, cb?: (err?: Error) => void): void;
}

/**
 * There's a difference in `searchParams` between URL from
 * `lib` and URL from `url` (node) that makes using the same
 * not possible for us.
 */
export interface NodeSocketAdapter {
  new (address: string | NodeURL, options?: unknown): NodeSocketClient;
  new (
    address: string | NodeURL,
    protocols?: string | string[],
    options?: unknown
  ): NodeSocketClient;
}

export type WebSocketAdapter = new (
  url: string | URL,
  protocols?: string | string[]
) => WebSocketClient;

export interface SDKCredential {
  token?: string;
  authorizationState?: string;
  // Should not be use in the client side
  secret?: {
    projectId: string;
    projectToken: string;
  };
}

export type ResourceType = 'app' | 'call' | 'room' | 'subscriber';

// REST Responses

export interface GetAddressResponse {
  id: string;

  display_name: string;
  name: string;
  preview_url?: string;
  cover_url?: string;
  resource_id: string;
  type: ResourceType;
  channels: {
    audio?: string;
    messaging?: string;
    video?: string;
  };
  locked: boolean;
  created_at: string;
}

export interface GetSubscriberInfoResponse {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  display_name?: string;
  job_title?: string;
  time_zone?: number;
  country?: string;
  region?: string;
  company_name?: string;
  push_notification_key: string;
  app_settings?: {
    display_name: string;
    scopes: string[];
  };
  fabric_addresses: GetAddressResponse[];
}

export interface GetConversationMessageResponse {
  id: string;
  from_fabric_address_id: string;
  group_id: string;
  ts: number;
  details: ConversationDetails;
  type: string;
  subtype: string;
  kind?: string;
  text?: string;
}

export interface GetConversationResponse {
  id: string;
  address_id: string;
  group_id: string;
  created_at: number;
  from_fabric_address_id: string;
  last_message_at: number;
  metadata: Record<string, unknown>;
  name: string;
}

export type MediaDirection = RTCRtpTransceiverDirection;
export interface MediaDirections {
  audio: MediaDirection;
  video: MediaDirection;
}
