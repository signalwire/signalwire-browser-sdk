import { jwtDecode } from 'jwt-decode';
import { filter, firstValueFrom, type Observable } from 'rxjs';

import { Destroyable } from '../behaviors/Destroyable';
import { DependencyContainer } from '../containers/DependencyContainer';
import { ClientPreferences, PreferencesContainer } from '../containers/PreferencesContainer';
import { DependencyError, InvalidCredentialsError, UnexpectedError } from '../core/errors';
import { Subscriber } from '../core/model/Subscriber';
import { RPCExecute } from '../core/RPCMessages';
import { ClientSessionManager, ClientSession } from '../managers/ClientSessionManager';
import { ConversationsManager } from '../managers/ConversationsManager';
import { DirectoryManager } from '../managers/DirectoryManager';
import { TransportManager } from '../managers/TransportManager';
import { isBrowser } from '../utils/isBrowser';
import { getLogger } from '../utils/logger';

import type { DeviceController } from '../controllers/DeviceController';
import type { MediaOptions } from '../controllers/RTCPeerConnectionController';
import type { NodeSocketAdapter, SDKCredential, WebSocketAdapter } from '../core/interfaces';
import type { Address } from '../core/model/Address';
import type { CallInterface } from '../core/model/types/call.types';
import type { Storage } from '../dependencies/interfaces';

const logger = getLogger();

interface JWTHeader {
  ch?: string;
  typ?: string;
}
export interface SubscriberClientOptions {
  skipConnection?: boolean;
  skipRegister?: boolean;
  skipReconnect?: boolean;
  skipDeviceMonitoring?: boolean;
  storageImplementation?: Storage;
  webSocketConstructor?: WebSocketAdapter | NodeSocketAdapter;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface DialOptions extends MediaOptions {
  // Define any options for dialing here
}

class SubscriberClient extends Destroyable {
  public preferences = new ClientPreferences();
  public subscriber!: Subscriber;
  private _directory?: DirectoryManager;
  private _transport!: TransportManager;
  private _clientSession!: ClientSessionManager;
  private _publicSession!: ClientSession;
  private _deviceController!: DeviceController;
  private _isConnected$ = this.createBehaviorSubject<boolean>(false);
  private _isRegistered$ = this.createBehaviorSubject<boolean>(false);
  private _options: SubscriberClientOptions = {};

  constructor(credentials: SDKCredential, options: SubscriberClientOptions = {}) {
    super();
    this._options = {
      ...PreferencesContainer.instance.defaultSubscriberClientOptions,
      ...options
    };

    // Set custom storage implementation if provided
    if (this._options.storageImplementation) {
      DependencyContainer.instance.storageImpl = this._options.storageImplementation;
    }

    if (this._options.webSocketConstructor) {
      DependencyContainer.instance.WebSocket = this._options.webSocketConstructor;
    }

    this._deviceController = DependencyContainer.instance.deviceController;
    if (!this._options.skipDeviceMonitoring) {
      this._deviceController.enableDeviceMonitoring();
    }

    this.validateCredentials(credentials);

    this.init().catch((error) => {
      logger.error('[SubscriberClient] Initialization error:', error);
    });
  }

  private validateCredentials(credentials: SDKCredential) {
    if (credentials.token) {
      try {
        const decodeHeader: JWTHeader = jwtDecode(credentials.token, { header: true });
        DependencyContainer.instance.ch = decodeHeader.ch;
      } catch (error) {
        logger.error('[SubscriberClient] Invalid JWT token provided in credentials:', error);
        throw new InvalidCredentialsError('Invalid JWT token provided in credentials.');
      }
    }
    if (credentials.secret) {
      if (isBrowser()) {
        logger.warn(
          '[SubscriberClient] Secret provided in credentials while running in browser environment.'
        );
      }
    }
    if (!credentials.token && !credentials.secret && !credentials.authorizationState) {
      logger.error('[SubscriberClient] No valid authentication credentials provided.');
      throw new InvalidCredentialsError('No valid authentication credentials provided.');
    }
    DependencyContainer.instance.credential = credentials;
  }

  private async init() {
    // Initialize subscriber first (before transport) to fetch subscriber info
    this.subscriber = new Subscriber();

    if (this._options.skipReconnect) {
      await DependencyContainer.instance.attachManager.flush();
    }

    if (!this._options.skipConnection) {
      await this.connect();
    }

    if (!this._options.skipRegister) {
      // eventually register after the authentication
      void this.register();
    }

    // eventually reconnect to attached calls after the authentication
    void this.handleAttachments();
  }

  private async handleAttachments() {
    try {
      await this.waitAuthentication();
      await DependencyContainer.instance.attachManager.reattachCalls(this._clientSession);
    } catch (error) {
      logger.error('[SubscriberClient] Failed to reattach calls:', error);
    }
  }

  public async connect(): Promise<void> {
    // Wait for subscriber to be fetched first to get the subscriber ID
    try {
      const fetched = await firstValueFrom(this.subscriber.fetched$);

      if (!fetched) {
        throw new UnexpectedError(
          'Failed to fetch subscriber information - fetched$ emitted false'
        );
      }

      // Set the subscriber ID in the dependency container
      DependencyContainer.instance.subscriber = this.subscriber;
    } catch (error) {
      logger.error(
        `[SubscriberClient] Failed to fetch subscriber information: ${error instanceof Error ? error.message : 'Unknown error'}. ` +
          `This usually means the subscriber token is invalid or expired.`
      );
      throw new UnexpectedError('Error to fetching subscriber information');
    }

    // Now initialize transport and session with subscriber ID available
    this._transport = new TransportManager();
    this._clientSession = new ClientSessionManager(
      DependencyContainer.instance.credential,
      this._transport
    );
    this._publicSession = new ClientSession(this._clientSession);

    await this._clientSession.connect();
    this._directory = new DirectoryManager(this._clientSession);
    DependencyContainer.instance.directoryManager = this._directory;
    DependencyContainer.instance.conversationManager = new ConversationsManager(
      this._clientSession
    );
    this._isConnected$.next(true);
  }

  public get directory(): DirectoryManager {
    if (!this._directory) {
      throw new DependencyError('Client not connected');
    }
    return this._directory;
  }

  public get isRegistered$(): Observable<boolean> {
    return this._isRegistered$.asObservable();
  }

  public get isRegistered(): boolean {
    return this._isRegistered$.value;
  }

  public get isConnected(): boolean {
    return this._isConnected$.value;
  }

  public get isConnected$(): Observable<boolean> {
    return this._isConnected$.asObservable();
  }

  public async disconnect(): Promise<void> {
    await this._clientSession.disconnect();
    this._clientSession.destroy();
    this._isConnected$.next(false);
  }

  private async waitAuthentication(): Promise<void> {
    await firstValueFrom(
      this._clientSession.authenticated$.pipe(filter((authenticated) => authenticated))
    );
  }

  public async register(): Promise<void> {
    try {
      // Wait for client session to be authenticated before registering subscriber
      await this.waitAuthentication();
      await this._transport.execute(RPCExecute({ method: 'subscriber.online', params: {} }));
      this._isRegistered$.next(true);
    } catch (error) {
      logger.error('[SubscriberClient] Failed to register subscriber:', error);
    }
  }

  public async unregister(): Promise<void> {
    try {
      await this._transport.execute(RPCExecute({ method: 'subscriber.offline', params: {} }));
      this._isRegistered$.next(false);
    } catch (error) {
      logger.error('[SubscriberClient] Failed to unregister subscriber:', error);
      throw error;
    }
  }

  public async dial(
    destination: string | Address,
    options: DialOptions = {}
  ): Promise<CallInterface> {
    return this._clientSession.createOutboundCall(destination, {
      ...PreferencesContainer.instance.preferredMediaOptions,
      ...options
    });
  }

  public get audioInputDevices$(): Observable<MediaDeviceInfo[]> {
    return this._deviceController.audioInputDevices$;
  }

  public get audioInputDevices(): MediaDeviceInfo[] {
    return this._deviceController.audioInputDevices;
  }

  public get audioOutputDevices$(): Observable<MediaDeviceInfo[]> {
    return this._deviceController.audioOutputDevices$;
  }

  public get audioOutputDevices(): MediaDeviceInfo[] {
    return this._deviceController.audioOutputDevices;
  }

  public get videoInputDevices$(): Observable<MediaDeviceInfo[]> {
    return this._deviceController.videoInputDevices$;
  }

  public get videoInputDevices(): MediaDeviceInfo[] {
    return this._deviceController.videoInputDevices;
  }

  public get session(): ClientSession {
    return this._publicSession;
  }
}

export { SubscriberClient };
