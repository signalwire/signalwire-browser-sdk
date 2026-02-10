import { jwtDecode } from 'jwt-decode';
import { filter, firstValueFrom, of, switchMap, type Observable } from 'rxjs';

import { Destroyable } from '../behaviors/Destroyable';
import { DependencyContainer } from '../containers/DependencyContainer';
import { ClientPreferences, PreferencesContainer } from '../containers/PreferencesContainer';
import { Subscriber } from '../core/entities/Subscriber';
import { DependencyError, InvalidCredentialsError, UnexpectedError } from '../core/errors';
import { RPCExecute } from '../core/RPCMessages';
import { AttachManager } from '../managers/AttachManager';
import { ClientSessionManager, ClientSessionWrapper } from '../managers/ClientSessionManager';
import { ConversationsManager } from '../managers/ConversationsManager';
import { DirectoryManager } from '../managers/DirectoryManager';
import { TransportManager } from '../managers/TransportManager';
import { getLogger } from '../utils/logger';

import type { Address } from '../core/entities/Address';
import type { Directory } from '../core/entities/Directory';
import type { Call } from '../core/entities/types/call.types';
import type {
  NodeSocketAdapter,
  SDKCredential,
  WebSocketAdapter
} from '../core/types/common.types';
import type { MediaOptions } from '../core/types/media.types';
import type { CredentialProvider, Storage } from '../dependencies/interfaces';
import type { DeviceController } from '../interfaces/DeviceController';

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

const buildOptionsFromDestination = (destination: string | Address): DialOptions => {
  if (typeof destination === 'string') {
    const queryStartIndex = destination.indexOf('?');
    if (queryStartIndex !== -1) {
      const queryString = destination.substring(queryStartIndex + 1);
      const params = new URLSearchParams(queryString);
      const channel = params.get('channel');

      if (channel === 'video') {
        return { audio: true, video: true };
      } else if (channel === 'audio') {
        return { audio: true, video: false };
      }
    }
  }

  return {};
};
class SubscriberClient extends Destroyable implements DeviceController {
  public preferences = new ClientPreferences();
  public subscriber!: Subscriber;
  private _directory?: Directory;
  private _transport!: TransportManager;
  private _clientSession!: ClientSessionManager;
  private _publicSession!: ClientSessionWrapper;
  private _deviceController!: DeviceController;
  private _attachManager?: AttachManager;
  private _isConnected$ = this.createBehaviorSubject<boolean>(false);
  private _isRegistered$ = this.createBehaviorSubject<boolean>(false);
  private _errors$ = this.createSubject<Error>();
  private _options: SubscriberClientOptions = {};
  private _refreshTimerId?: ReturnType<typeof setTimeout>;

  constructor(credentialProvider: CredentialProvider, options: SubscriberClientOptions = {}) {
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
    this.subscribeTo(this._deviceController.errors$, (error) => {
      this._errors$.next(error);
    });

    this.validateCredentials(credentialProvider)
      .then(() => {
        this.init().catch((error: unknown) => {
          logger.error('[SubscriberClient] Initialization error:', error);
          this._errors$.next(error instanceof Error ? error : new Error(String(error)));
        });
      })
      .catch((error: unknown) => {
        logger.error('[SubscriberClient] Initialization error:', error);
        this._errors$.next(error instanceof Error ? error : new Error(String(error)));
      });
  }

  private async validateCredentials(
    credentialProvider: CredentialProvider,
    credentials?: SDKCredential
  ): Promise<void> {
    const _credentials = credentials ?? (await credentialProvider.authenticate());
    if (_credentials.token) {
      try {
        const decodeHeader: JWTHeader = jwtDecode(_credentials.token, { header: true });
        DependencyContainer.instance.ch = decodeHeader.ch;
      } catch (error) {
        logger.error('[SubscriberClient] Invalid JWT token provided in credentials:', error);
        throw new InvalidCredentialsError('Invalid JWT token provided in credentials.');
      }
    }
    if (!_credentials.token && !_credentials.authorizationState) {
      logger.error('[SubscriberClient] No valid authentication credentials provided.');
      throw new InvalidCredentialsError('No valid authentication credentials provided.');
    }

    if (_credentials.expiry_at && _credentials.expiry_at < Date.now()) {
      logger.error('[SubscriberClient] Provided credentials have expired.');
      throw new InvalidCredentialsError('Provided credentials have expired.');
    }

    if (_credentials.expiry_at && credentialProvider.refresh) {
      const refreshFn = credentialProvider.refresh;
      const refreshInterval = Math.max(_credentials.expiry_at - Date.now() - 5000, 1000);
      this._refreshTimerId = setTimeout(async () => {
        try {
          const newCredentials = await refreshFn();
          DependencyContainer.instance.credential = newCredentials;
          logger.info('[SubscriberClient] Credentials refreshed successfully.');
          // Schedule next refresh
          this.validateCredentials(credentialProvider, newCredentials).catch((error: unknown) => {
            logger.error('[SubscriberClient] Credential refresh error:', error);
            this._errors$.next(error instanceof Error ? error : new Error(String(error)));
          });
        } catch (error: unknown) {
          logger.error('[SubscriberClient] Credential refresh failed:', error);
          this._errors$.next(error instanceof Error ? error : new Error(String(error)));
        }
      }, refreshInterval);
    }

    DependencyContainer.instance.credential = _credentials;
  }

  private async init() {
    // Initialize subscriber first (before transport) to fetch subscriber info
    this.subscriber = new Subscriber(DependencyContainer.instance.http);

    if (this._options.skipReconnect) {
      await DependencyContainer.attachManager.flush();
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
    if (!this._attachManager) {
      logger.error('[SubscriberClient] AttachManager not initialized');
      return;
    }
    try {
      await this.waitAuthentication();
      await this._attachManager.reattachCalls();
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
      throw new UnexpectedError('Error fetching subscriber information');
    }

    // Now initialize transport and session with subscriber ID available
    const deps = DependencyContainer.instance;
    this._transport = new TransportManager(
      deps.storage,
      deps.protocolKey,
      deps.WebSocket,
      PreferencesContainer.instance.relayHost ?? deps.relayHost
    );

    // Create AttachManager (needed by CallFactory -> VertoManager)
    this._attachManager = new AttachManager(
      deps.storage,
      deps.deviceController,
      PreferencesContainer.instance.reconnectCallsTimeout,
      deps.attachedCallsKey
    );

    this._clientSession = new ClientSessionManager(
      deps.credential,
      this._transport,
      deps.storage,
      deps.authorizationStateKey,
      deps.deviceController,
      this._attachManager
    );
    this._publicSession = new ClientSessionWrapper(this._clientSession);

    await this._clientSession.connect();

    // Create conversationManager first to inject into DirectoryManager
    DependencyContainer.instance.conversationManager = new ConversationsManager(
      this._clientSession
    );

    // Create directory with all dependencies injected
    this._directory = new DirectoryManager(
      DependencyContainer.instance.http,
      this._clientSession,
      DependencyContainer.instance.conversationManager
    );
    this._clientSession.setDirectory(this._directory);

    this._isConnected$.next(true);
  }

  public get directory(): Directory {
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

  public get ready$(): Observable<boolean> {
    return this._isConnected$.pipe(
      switchMap((connected) => (connected ? this._clientSession.authenticated$ : of(false)))
    );
  }

  public get errors$(): Observable<Error> {
    return this._errors$.asObservable();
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

  public async dial(destination: string | Address, options: DialOptions = {}): Promise<Call> {
    const computed_options = {
      ...PreferencesContainer.instance.preferredMediaOptions,
      ...buildOptionsFromDestination(destination),
      ...options
    };
    logger.debug('[SubscriberClient] Dialing with options:', computed_options);
    return this._clientSession.createOutboundCall(destination, computed_options);
  }

  public get session(): ClientSessionWrapper {
    return this._publicSession;
  }

  // DeviceController interface implementation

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

  public get selectedAudioInputDevice$(): Observable<MediaDeviceInfo | null> {
    return this._deviceController.selectedAudioInputDevice$;
  }
  public get selectedAudioOutputDevice$(): Observable<MediaDeviceInfo | null> {
    return this._deviceController.selectedAudioOutputDevice$;
  }
  public get selectedVideoInputDevice$(): Observable<MediaDeviceInfo | null> {
    return this._deviceController.selectedVideoInputDevice$;
  }
  public get selectedAudioInputDevice(): MediaDeviceInfo | null {
    return this._deviceController.selectedAudioInputDevice;
  }
  public get selectedAudioOutputDevice(): MediaDeviceInfo | null {
    return this._deviceController.selectedAudioOutputDevice;
  }
  public get selectedVideoInputDevice(): MediaDeviceInfo | null {
    return this._deviceController.selectedVideoInputDevice;
  }
  public get selectedAudioInputDeviceConstraints(): MediaTrackConstraints {
    return this._deviceController.selectedAudioInputDeviceConstraints;
  }
  public get selectedVideoInputDeviceConstraints(): MediaTrackConstraints {
    return this._deviceController.selectedVideoInputDeviceConstraints;
  }

  public deviceInfoToConstraints(deviceInfo: MediaDeviceInfo | null): MediaTrackConstraints {
    return this._deviceController.deviceInfoToConstraints(deviceInfo);
  }

  public selectAudioInputDevice(device: MediaDeviceInfo | null): void {
    this._deviceController.selectAudioInputDevice(device);
  }

  public selectVideoInputDevice(device: MediaDeviceInfo | null): void {
    this._deviceController.selectVideoInputDevice(device);
  }

  public selectAudioOutputDevice(device: MediaDeviceInfo | null): void {
    this._deviceController.selectAudioOutputDevice(device);
  }

  public enableDeviceMonitoring(): void {
    this._deviceController.enableDeviceMonitoring();
  }

  public disableDeviceMonitoring(): void {
    this._deviceController.disableDeviceMonitoring();
  }

  public override destroy(): void {
    if (this._refreshTimerId) {
      clearTimeout(this._refreshTimerId);
      this._refreshTimerId = undefined;
    }
    super.destroy();
  }
}
export { SubscriberClient };
