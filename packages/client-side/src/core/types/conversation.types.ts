import type { EntityCollectionTransformed } from '../../behaviors/Collection';

/**
 * Address history entry from conversation messages
 * Uses ID references to avoid circular dependencies with Address model
 */
export interface AddressHistory {
  id: string;
  kind: string;
  status: string;
  started: number;
  ended?: number;
  fromAddressId: string; // Changed from fromAddress$: Observable<Address>
}

/**
 * Text message from conversation
 * Uses ID references to avoid circular dependencies with Address model
 */
export interface TextMessage {
  id: string;
  fromAddressId: string; // Changed from fromAddress$: Observable<Address>
  created: number;
  text: string;
}

/**
 * Conversation message response from backend
 */
export interface GetConversationMessageResponse {
  id: string;
  from_fabric_address_id: string;
  group_id: string;
  ts: number;
  details: import('../RPCMessages/types/common').ConversationDetails;
  type: string;
  subtype: string;
  kind?: string;
  text?: string;
}

/**
 * Collection type for address history
 */
export type AddressHistoryCollection = EntityCollectionTransformed<
  GetConversationMessageResponse,
  AddressHistory
>;

/**
 * Collection type for text messages
 */
export type TextMessageCollection = EntityCollectionTransformed<
  GetConversationMessageResponse,
  TextMessage
>;

/**
 * Conversation metadata response
 */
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
