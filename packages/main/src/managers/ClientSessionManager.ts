import {
  catchError,
  combineLatest,
  defer,
  filter,
  firstValueFrom,
  from,
  lastValueFrom,
  map,
  shareReplay,
  take,
  takeUntil,
  tap,
  timeout
} from 'rxjs';

import { CallFactory } from './CallFactory';
import { Address } from '../core/entities/Address';
import {
  AuthStateHandlerError,
  CallCreateError,
  DependencyError,
  UnexpectedError,
  VertoInviteHandlerError
} from '../core/errors';
import { RPCConnect } from '../core/RPCMessages';
import {
  isSignalwireAuthorizationStateMetadata,
  isSignalwireRequest,
  isWebrtcMessageMetadata
} from '../core/RPCMessages/guards/events.guards';
import { isVertoInviteMessage } from '../core/RPCMessages/guards/verto.guards';
import { Destroyable, isRPCConnectResult } from '../core/utils';
import { filterAs } from '../operators/filterEventAs';
import { throwOnRPCError } from '../operators/throwOnRPCError';
import { getLogger } from '../utils/logger';

import type { AttachManager } from './AttachManager';
import type { StorageManager } from './StorageManager';
import type { TransportManager } from './TransportManager';
import type { WebRTCCall } from '../core/entities/Call';
import type { Directory } from '../core/entities/Directory';
import type { Call, CallOptions } from '../core/entities/types/call.types';
import type {
  RPCConnectParams,
  RPCConnectAuthentication,
  Authorization
} from '../core/RPCMessages';
import type { JSONRPCRequest, JSONRPCResponse } from '../core/RPCMessages/types/base';
import type { VertoInviteParams } from '../core/RPCMessages/types/verto';
import type { SDKCredential, JSONSerializable } from '../core/types/common.types';
import type { PendingRPCOptions } from '../core/utils';
import type { ClientSession } from '../interfaces/ClientSession';
import type { DeviceController } from '../interfaces/DeviceController';
import type { Observable } from 'rxjs';

const logger = getLogger();

const getAddressSearchURI = (options: CallOptions): string => {
  const to = options.to?.split('?')[0];
  const from = options.from?.startsWith('subscriber://')
    ? options.from.replace('subscriber://', '')
    : options.from;
  const name = to ?? from;
  if (!name) {
    throw new UnexpectedError('Error building Address name');
  }
  return name;
};

export class ClientSessionManager extends Destroyable implements ClientSession {
  private callFactory: CallFactory;
  private callCreateTimeout = 6000;
  private readonly agent = `signalwire-typescript-sdk/1.0.0`;
  private readonly eventAcks = true;
  public initialized$: Observable<boolean>;
  public authorization$ = this.createSubject<Authorization>();
  private authorizationState$ = this.createReplaySubject<string | undefined>(1);
  private connectVersion = {
    major: 4,
    minor: 0,
    revision: 0
  };
  private _errors$ = this.createSubject<Error>();
  private _directory?: Directory;

  private _authenticated$ = this.createBehaviorSubject<boolean>(false);

  private _subscriberInfo$ = this.createBehaviorSubject<Address | null>(null);
  private _calls$ = this.createBehaviorSubject<Record<string, Call>>({});
  private _iceServers$ = this.createBehaviorSubject<RTCIceServer[]>([]);

  constructor(
    private credential: SDKCredential,
    private readonly transport: TransportManager,
    private readonly storage: StorageManager,
    private readonly authorizationStateKey: string,
    deviceController: DeviceController,
    private readonly attachManager: AttachManager
  ) {
    super();
    attachManager.setSession(this);
    this.callFactory = new CallFactory(this, deviceController, attachManager);
    this.initialized$ = defer(() => from(this.init())).pipe(
      shareReplay(1),
      takeUntil(this.destroyed$)
    );
  }
  public get incomingCalls$(): Observable<Call[]> {
    return this.calls$.pipe(map((calls) => calls.filter((call) => call.direction === 'inbound')));
  }

  public get incomingCalls(): Call[] {
    const calls = Object.values(this._calls$.value);
    return calls.filter((call) => call.direction === 'inbound');
  }

  public get subscriberInfo$(): Observable<Address | null> {
    return this._subscriberInfo$.asObservable();
  }

  public get subscriberInfo(): Address | null {
    return this._subscriberInfo$.value;
  }

  public get calls$(): Observable<Call[]> {
    return this._calls$.pipe(map((calls) => Object.values(calls)));
  }

  public get calls(): Call[] {
    return Object.values(this._calls$.value);
  }

  public get iceServers(): RTCIceServer[] | undefined {
    return this._iceServers$.value;
  }

  public get errors$(): Observable<Error> {
    return this._errors$.asObservable();
  }

  public get authenticated$(): Observable<boolean> {
    return this._authenticated$.asObservable();
  }

  public get authenticated(): boolean {
    return this._authenticated$.value;
  }

  /**
   * Set the directory instance
   * Called by SubscriberClient after directory is created
   * @internal
   */
  public setDirectory(directory: Directory): void {
    this._directory = directory;
  }

  public async execute<T extends JSONRPCResponse = JSONRPCResponse>(
    request: JSONRPCRequest,
    options?: PendingRPCOptions
  ): Promise<T> {
    try {
      return await this.transport.execute(request, options);
    } catch (error) {
      logger.debug('[Session] Execute Error', error);
      this._errors$.next(
        error instanceof Error ? error : new Error(String(error), { cause: error })
      );
      throw error;
    }
  }

  public send(message: JSONSerializable): void {
    this.transport.send(message);
  }

  private async init(): Promise<boolean> {
    await this.loadAuthorizationStateFromStorage();
    this.setupMessageHandlers();
    return true;
  }

  private setupMessageHandlers(): void {
    logger.debug('[Session] Setting up message handlers');

    this.subscribeTo(this.authStateEvent$, async (authStateEvent) => {
      logger.debug('[Session] Authorization state event received:', authStateEvent);
      try {
        await this.updateAuthorizationStateInStorage(authStateEvent.authorization_state);
      } catch (error) {
        logger.error('[Session] Failed to handle authorization state update:', error);
        this._errors$.next(new AuthStateHandlerError(error));
      }
    });

    this.subscribeTo(
      this.transport.connectionStatus$.pipe(filter((status) => status === 'connected')),
      async () => {
        try {
          logger.debug('[Session] Connection established, initiating authentication');
          await this.authenticate();
        } catch (error) {
          this.handleAuthenticationError(error as Error).catch((err) => {
            logger.error('[Session] Error handling authentication failure:', err);
          });
        }
      }
    );

    this.subscribeTo(this.vertoInvite$, async (invite) => {
      logger.debug('[Session] Verto invite received:', invite);
      try {
        await this.createInboundCall(invite);
      } catch (error) {
        logger.error('[Session] Error handling Verto invite:', error);
        this._errors$.next(new VertoInviteHandlerError(error));
      }
    });
  }

  private async loadAuthorizationStateFromStorage(): Promise<void> {
    try {
      const storedState = await this.storage.getItem<string>(this.authorizationStateKey);
      // Always emit a value, even if undefined, so combineLatest can proceed
      this.authorizationState$.next(storedState ?? undefined);
    } catch (error) {
      logger.error('Failed to retrieve authorization state from storage:', error);
      // Emit undefined on error so authentication can proceed without stored state
      this.authorizationState$.next(undefined);
    }
  }

  private async updateAuthorizationStateInStorage(authorizationState?: string): Promise<void> {
    if (!authorizationState) {
      logger.debug('[Session] Removing authorization state from storage');
      try {
        await this.storage.removeItem(this.authorizationStateKey);
      } catch (error) {
        logger.error('Failed to remove authorization state from storage:', error);
        throw error;
      }
      return;
    }

    try {
      logger.debug('[Session] Updating authorization state in storage');
      await this.storage.setItem(this.authorizationStateKey, authorizationState);
      this.authorizationState$.next(authorizationState);
    } catch (error) {
      logger.error('Failed to retrieve authorization state from storage:', error);
      throw error;
    }
  }

  private get authStateEvent$() {
    return this.signalingEvent$.pipe(
      tap((msg) => {
        logger.debug('[Session] Received incoming message:', msg);
      }),
      filterAs(isSignalwireAuthorizationStateMetadata, 'params'),
      tap((event) => {
        logger.debug('[Session] Authorization state event received:', event.authorization_state);
      })
    );
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
  public get signalingEvent$() {
    return this.transport.incomingEvent$.pipe(filterAs(isSignalwireRequest, 'params'));
  }

  private get vertoInvite$() {
    return this.signalingEvent$.pipe(
      filter(isWebrtcMessageMetadata),
      filter((event) => isVertoInviteMessage(event.params)),
      map((event) => ({
        node_id: event.node_id,
        ...(event.params.params as VertoInviteParams)
      }))
    );
  }

  private get contexts(): string[] {
    return [];
  }

  private get eventing(): string[] {
    return [];
  }

  private get topics(): string[] {
    return [];
  }

  private get authentication(): RPCConnectAuthentication {
    if (!this.credential.token) {
      throw new DependencyError('Credential token is undefined');
    }
    return {
      jwt_token: this.credential.token
    };
  }

  async connect(): Promise<void> {
    // Ensure session is initialized before proceeding
    await firstValueFrom(this.initialized$);

    // Now initiate the connection - the subscription above will handle authentication
    await this.transport.connect();
  }

  private async handleAuthenticationError(error: Error): Promise<void> {
    logger.error('Authentication error:', error);
    this._errors$.next(error);
    if (error.message === 'Requester validation failed') {
      // the server is not accepting our credentials, potentially corrupted authorizationState or protocol
      try {
        await this.cleanupStoredConnectionParams();
      } catch (error) {
        logger.error('Failed to cleanup stored connection params:', error);
      } finally {
        this.transport.reconnect();
      }
    }
  }

  async cleanupStoredConnectionParams(): Promise<void> {
    await this.transport.setProtocol(undefined);
    await this.updateAuthorizationStateInStorage(undefined);
    await this.attachManager.detachAll();
  }

  protected async updateAuthState(authorization_state: string): Promise<void> {
    try {
      await this.storage.setItem(this.authorizationStateKey, authorization_state);
    } catch (error) {
      logger.error('Failed to update authorization state in storage:', error);
      this._errors$.next(new AuthStateHandlerError(error));
    }
  }

  private async authenticate(): Promise<void> {
    logger.debug('[Session] Starting authentication process');

    const params: RPCConnectParams = {
      authentication: this.authentication,
      version: this.connectVersion,
      agent: this.agent,
      contexts: this.contexts,
      eventing: this.eventing,
      topics: this.topics,

      event_acks: this.eventAcks
    };

    const persistedParams = await firstValueFrom(
      combineLatest({
        protocol: this.transport.protocol$,

        authorization_state: this.authorizationState$
      }).pipe(take(1))
    );

    logger.debug('[Session] Persisted params:\n', {
      protocol: persistedParams.protocol,
      authStateLength: persistedParams.authorization_state?.length
    });

    const rpcConnectRequest = RPCConnect({ ...params, ...persistedParams });

    const response = await lastValueFrom(
      from(this.transport.execute(rpcConnectRequest)).pipe(
        throwOnRPCError(),
        map((res) => res.result),
        filter(isRPCConnectResult),
        tap(() => {
          logger.debug('[Session] Response passed filter, processing authentication result');
        }),
        take(1),
        catchError((err) => {
          logger.error('[Session] Authentication RPC failed:', err);
          throw err;
        })
      )
    );

    logger.debug('[Session] Processing authentication result:', {
      hasProtocol: !!response.protocol,
      hasAuthorization: !!response.authorization,
      hasIceServers: !!response.ice_servers
    });

    if (response.protocol) {
      await this.transport.setProtocol(response.protocol);
    }
    this.authorization$.next(response.authorization);
    this._iceServers$.next(response.ice_servers ?? []);
    this._authenticated$.next(true);

    logger.debug('[Session] Authentication completed successfully');
  }

  async disconnect(): Promise<void> {
    this.transport.disconnect();
    this._authenticated$.next(false);
    await this.cleanupStoredConnectionParams();
  }

  private async createInboundCall(invite: VertoInviteParams & { node_id: string }): Promise<void> {
    const callSession = await this.createCall({
      nodeId: invite.node_id,
      callId: invite.callID,
      initOffer: invite.sdp,
      toName: invite.callee_id_name,
      to: invite.callee_id_number,
      fromName: invite.caller_id_name,
      from: invite.caller_id_number,
      displayDirection: invite.display_direction
    });

    await firstValueFrom(callSession.status$);

    this._calls$.next({
      [`${callSession.id}`]: callSession,
      ...this._calls$.value
    });
  }

  public async createOutboundCall(
    destination: string | Address,
    options: CallOptions = {}
  ): Promise<Call> {
    const destinationURI =
      destination instanceof Address ? destination.defaultChannel : destination;
    try {
      const callSession = await this.createCall({
        to: destinationURI,
        ...options
      });

      await firstValueFrom(
        callSession.selfId$.pipe(
          filter((id) => Boolean(id)),
          take(1),
          timeout(this.callCreateTimeout)
        )
      );

      this._calls$.next({
        [`${callSession.id}`]: callSession,
        ...this._calls$.value
      });

      return callSession;
    } catch (error) {
      logger.error('[Session] Error creating outbound call:', error);
      const callError = new CallCreateError('Call create timeout', error);
      this._errors$.next(callError);
      throw callError;
    }
  }

  private async createCall(options: CallOptions = {}): Promise<WebRTCCall> {
    try {
      if (!this._directory) {
        throw new DependencyError('Directory not initialized');
      }

      const addressURI = getAddressSearchURI(options);
      const addressId = await this._directory.findAddressIdByURI(addressURI);
      if (!addressId) {
        throw new DependencyError(`Address name: ${addressURI} not found`);
      }

      const address = this._directory.get(addressId);
      if (!address) {
        throw new DependencyError(`Address ID: ${addressId} not found`);
      }

      const callSession = this.callFactory.createCall(address, {
        ...options
      });

      callSession.status$
        .pipe(
          filter((status) => status === 'destroyed'),
          take(1)
        )
        .subscribe(() => {
          const { [`${callSession.id}`]: _, ...remainingCalls } = this._calls$.value;
          this._calls$.next(remainingCalls);
        });

      return callSession;
    } catch (error) {
      logger.error('[Session] Error creating call session:', error);
      throw new CallCreateError('Call create error', error);
    }
  }

  public destroy(): void {
    for (const call of Object.values(this._calls$.value)) {
      void call.hangup();
    }
    super.destroy();
  }
}

export class ClientSessionWrapper {
  constructor(private clientSessionManager: ClientSessionManager) {}

  public get authenticated$(): Observable<boolean> {
    return this.clientSessionManager.authenticated$;
  }

  public get authenticated(): boolean {
    return this.clientSessionManager.authenticated;
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
  public get signalingEvent$() {
    return this.clientSessionManager.signalingEvent$;
  }

  public async execute<T extends JSONRPCResponse = JSONRPCResponse>(
    request: JSONRPCRequest,
    options?: PendingRPCOptions
  ): Promise<T> {
    return this.clientSessionManager.execute(request, options);
  }

  public get incomingCalls$(): Observable<Call[]> {
    return this.clientSessionManager.incomingCalls$;
  }

  public get incomingCalls(): Call[] {
    return this.clientSessionManager.incomingCalls;
  }

  public get calls$(): Observable<Call[]> {
    return this.clientSessionManager.calls$;
  }

  public get calls(): Call[] {
    return this.clientSessionManager.calls;
  }
}
