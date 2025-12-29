import { DeviceController } from '../controllers/DeviceController';
import { DependencyError } from '../core/errors';
import { DefaultLocalStorage } from '../dependencies/DefaultLocalStorage';
import { AttachManager } from '../managers/AttachManager';
import { HTTPRequestManager } from '../managers/HTTPRequestManager';
import { StorageManager } from '../managers/StorageManager';

import type { NodeSocketAdapter, SDKCredential, WebSocketAdapter } from '../core/interfaces';
import type { Subscriber } from '../core/model/Subscriber';
import type { Storage } from '../dependencies/interfaces';
import type { ConversationsManager } from '../managers/ConversationsManager';
import type { DirectoryManager } from '../managers/DirectoryManager';

export class DependencyContainer {
  static get instance(): DependencyContainer {
    this._instance ??= new DependencyContainer();
    return this._instance;
  }
  private _directoryManager?: DirectoryManager;

  private _conversationManager?: ConversationsManager;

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
  private _httpRequestManager?: HTTPRequestManager;
  private _deviceController?: DeviceController;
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

  public get http(): HTTPRequestManager {
    this._httpRequestManager ??= new HTTPRequestManager(this._baseURL, this._credential);
    return this._httpRequestManager;
  }

  public get attachManager(): AttachManager {
    this._attachManager ??= new AttachManager();
    return this._attachManager;
  }

  public get directoryManager(): DirectoryManager {
    if (!this._directoryManager) {
      throw new DependencyError('DirectoryManager');
    }
    return this._directoryManager;
  }

  public set directoryManager(directoryManager: DirectoryManager) {
    this._directoryManager = directoryManager;
  }

  public get conversationManager(): ConversationsManager {
    if (!this._conversationManager) {
      throw new DependencyError('ConversationsManager');
    }
    return this._conversationManager;
  }

  public set conversationManager(conversationManager: ConversationsManager) {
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
    this._deviceController ??= new DeviceController();
    return this._deviceController;
  }

  public set baseURL(baseURL: string) {
    this._baseURL = baseURL;
    this._httpRequestManager = undefined;
  }

  public get credential(): SDKCredential {
    return this._credential;
  }

  public set credential(credential: SDKCredential) {
    this._credential = credential;
    this._httpRequestManager = undefined;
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
