import { PreferencesContainer } from './PreferencesContainer';
import { HTTPRequestController } from '../controllers/HTTPRequestController';
import { NavigatorDeviceController } from '../controllers/NavigatorDeviceController';
import { DependencyError } from '../core/errors';
import { DefaultLocalStorage } from '../dependencies/DefaultLocalStorage';
import { AttachManager } from '../managers/AttachManager';
import { StorageManager } from '../managers/StorageManager';

import type { Subscriber } from '../core/entities/Subscriber';
import type {
  NodeSocketAdapter,
  SDKCredential,
  WebSocketAdapter
} from '../core/types/common.types';
import type { Storage } from '../dependencies/interfaces';
import type { ConversationsProvider } from '../interfaces/Conversations';
import type { Dependency } from '../interfaces/Dependency';
import type { DeviceController } from '../interfaces/DeviceController';

export class DependencyContainer implements Dependency {
  static get instance(): Dependency {
    this._instance ??= new DependencyContainer();
    return this._instance;
  }
  public static get attachManager(): AttachManager {
    const instance = DependencyContainer.instance as DependencyContainer;
    instance._attachManager ??= new AttachManager(
      instance.storage,
      instance.deviceController,
      PreferencesContainer.instance.reconnectCallsTimeout,
      instance.attachedCallsKey
    );
    return instance._attachManager;
  }

  private _conversationManager?: ConversationsProvider;

  private _subscriber?: Subscriber;

  private _host?: string;

  private _domain?: string;

  private static _instance?: DependencyContainer;
  private _storageManager?: StorageManager;
  private _storageImpl?: Storage;
  private _webSocketConstructor?: WebSocketAdapter | NodeSocketAdapter =
    typeof WebSocket !== 'undefined' ? WebSocket : undefined;
  private _baseURL: string = this.apiHost;
  private _credential: SDKCredential = {};
  private _httpRequestController?: HTTPRequestController;
  private _deviceController?: NavigatorDeviceController;
  private _attachManager?: AttachManager;

  private constructor() {
    // Private constructor to enforce singleton pattern
  }
  public get subscriberId(): string {
    return this.subscriber.id;
  }

  public get subscriber(): Subscriber {
    if (!this._subscriber) {
      throw new DependencyError('Subscriber');
    }
    return this._subscriber;
  }
  public set subscriber(subscriber: Subscriber) {
    this._subscriber = subscriber;
  }

  public get storage(): StorageManager {
    if (!this._storageManager) {
      // Lazily initialize storage implementation if not already set
      this._storageImpl ??= new DefaultLocalStorage();
      this._storageManager = new StorageManager(this._storageImpl);
    }
    return this._storageManager;
  }

  public get http(): HTTPRequestController {
    this._httpRequestController ??= new HTTPRequestController(this._baseURL, this._credential);
    return this._httpRequestController;
  }

  public get conversationManager(): ConversationsProvider {
    if (!this._conversationManager) {
      throw new DependencyError('ConversationsManager');
    }
    return this._conversationManager;
  }

  public set conversationManager(conversationManager: ConversationsProvider) {
    this._conversationManager = conversationManager;
  }

  public get WebSocket(): WebSocketAdapter | NodeSocketAdapter {
    if (!this._webSocketConstructor) {
      throw new DependencyError('WebSocket constructor');
    }
    return this._webSocketConstructor;
  }

  public set WebSocket(WebSocketConstructor: WebSocketAdapter | NodeSocketAdapter) {
    this._webSocketConstructor = WebSocketConstructor;
  }

  public get deviceController(): DeviceController {
    this._deviceController ??= new NavigatorDeviceController();
    return this._deviceController;
  }

  public get authorizationStateKey(): string {
    return `sw:${this.subscriberId}:as`;
  }

  public get protocolKey(): string {
    return `sw:${this.subscriberId}:pt`;
  }

  public get attachedCallsKey(): string {
    return `sw:${this.subscriberId}:att`;
  }

  public getSubscriberFromAddressId(): string {
    return this.subscriber.addresses[0]?.id ?? '';
  }

  public set baseURL(baseURL: string) {
    this._baseURL = baseURL;
    this._httpRequestController = undefined;
  }

  public get credential(): SDKCredential {
    return this._credential;
  }

  public set credential(credential: SDKCredential) {
    this._credential = credential;
    this._httpRequestController = undefined;
  }

  public set storageImpl(storageImpl: Storage) {
    this._storageImpl = storageImpl;
    this._storageManager = undefined;
  }

  public set ch(ch: string | undefined) {
    if (!ch) {
      return;
    }

    const firstDot = ch.indexOf('.');
    if (firstDot !== -1) {
      this._host = ch.substring(0, firstDot);
      this._domain = ch.substring(firstDot + 1);
    }
  }

  public get relayHost(): string {
    return `wss://${this._host ?? 'puc'}.${this._domain ?? 'signalwire.com'}`;
  }

  public get apiHost(): string {
    return `https://${this._host ?? 'fabric'}.${this._domain ?? 'signalwire.com'}`;
  }
}
