/**
 * Legacy interfaces file - now re-exports types from ./types/ and defines
 * types that need to reference model implementations
 * This file is kept for backwards compatibility
 * New code should import directly from ./types/ for pure types
 */

import type { Observable } from 'rxjs';
import type { Address } from './model/Address';
import type { EntityCollectionTransformed } from '../behaviors/Collection';

// Re-export all pure types from the types directory
export type * from './types/common.types';
export type * from './types/call.types';
export type * from './types/rpc.types';
export type * from './types/media.types';
export type * from './types/address.types';
export type * from './types/subscriber.types';

// Types that reference model implementations (cannot be in pure type files)
export interface AddressHistory {
  id: string;
  kind: string;
  status: string;
  started: number;
  ended?: number;
  fromAddress$: Observable<Address>;
  // TODO: Define the structure of address history here
}

export interface GetConversationMessageResponse {
  id: string;
  from_fabric_address_id: string;
  group_id: string;
  ts: number;
  details: import('./RPCMessages/types/common').ConversationDetails;
  type: string;
  subtype: string;
  kind?: string;
  text?: string;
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
