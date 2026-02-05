import type { ConversationsProvider } from './Conversations';
import type { DeviceController } from './DeviceController';
import type { HTTPRequestController } from '../controllers/HTTPRequestController';
import type { Subscriber } from '../core/entities/Subscriber';
import type {
  NodeSocketAdapter,
  SDKCredential,
  WebSocketAdapter
} from '../core/types/common.types';
import type { Storage } from '../dependencies/interfaces';
import type { StorageManager } from '../managers/StorageManager';

/**
 * Dependency interface for dependency injection container
 * Provides access to shared dependencies across the application
 */
export interface Dependency {
  readonly subscriberId: string;
  subscriber: Subscriber;
  readonly storage: StorageManager;
  readonly http: HTTPRequestController;
  conversationManager: ConversationsProvider;
  WebSocket: WebSocketAdapter | NodeSocketAdapter;
  readonly deviceController: DeviceController;
  credential: SDKCredential;
  readonly relayHost: string;
  readonly apiHost: string;
  baseURL: string;
  storageImpl: Storage;
  ch: string | undefined;
  readonly authorizationStateKey: string;
  readonly protocolKey: string;
  readonly attachedCallsKey: string;
  getSubscriberFromAddressId(): string;
}
