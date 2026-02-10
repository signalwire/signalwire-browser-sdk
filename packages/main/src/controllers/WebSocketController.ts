import { Destroyable } from '../behaviors/Destroyable';
import { UnexpectedError, WebSocketConnectionError, WebSocketTimeoutError } from '../core/errors';
import { getLogger } from '../utils/logger';

import type {
  NodeSocketAdapter,
  NodeSocketClient,
  WebSocketAdapter,
  WebSocketClient
} from '../core/types/common.types';
import type { Observable, Subject } from 'rxjs';

const logger = getLogger();

export type WebSocketConnectionStatus =
  | 'disconnected'
  | 'disconnecting'
  | 'reconnecting'
  | 'connected'
  | 'connecting';

export interface WebSocketControllerOptions {
  reconnectDelayMin?: number;
  reconnectDelayMax?: number;
  connectionTimeout?: number;
}

export class WebSocketController extends Destroyable {
  // Default configuration values

  private static readonly DEFAULT_RECONNECT_DELAY_MIN_MS = 1_000;

  private static readonly DEFAULT_RECONNECT_DELAY_MAX_MS = 30_000;

  private static readonly DEFAULT_CONNECTION_TIMEOUT_MS = 10_000;

  // Private state
  private socket?: WebSocketClient | NodeSocketClient;
  private messageQueue: (string | ArrayBuffer | Blob)[] = [];
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private connectionTimeoutTimer?: ReturnType<typeof setTimeout>;
  private currentReconnectDelay: number;
  private shouldReconnect = false;
  // Configuration
  private readonly reconnectDelayMin: number;
  private readonly reconnectDelayMax: number;
  private readonly connectionTimeout: number;
  // Observable streams
  private _status$ = this.createBehaviorSubject<WebSocketConnectionStatus>('disconnected');

  private _incomingMessages$ = this.createSubject<MessageEvent>();

  private _errors$ = this.createSubject<Error>();

  constructor(
    private WebSocketConstructor: WebSocketAdapter | NodeSocketAdapter,
    private endpoint: string,
    private outgoingMessages$: Subject<string | ArrayBuffer | Blob>,
    options: WebSocketControllerOptions = {}
  ) {
    super();
    this.reconnectDelayMin =
      options.reconnectDelayMin ?? WebSocketController.DEFAULT_RECONNECT_DELAY_MIN_MS;
    this.reconnectDelayMax =
      options.reconnectDelayMax ?? WebSocketController.DEFAULT_RECONNECT_DELAY_MAX_MS;
    this.connectionTimeout =
      options.connectionTimeout ?? WebSocketController.DEFAULT_CONNECTION_TIMEOUT_MS;
    this.currentReconnectDelay = this.reconnectDelayMin;

    // Subscribe to send$ to handle message sending
    this.subscriptions.push(
      this.outgoingMessages$.subscribe((data) => {
        this.send(data);
      })
    );
  }

  public get status$(): Observable<WebSocketConnectionStatus> {
    return this._status$.asObservable();
  }
  public get incomingMessages$(): Observable<MessageEvent> {
    return this._incomingMessages$.asObservable();
  }
  public get errors$(): Observable<Error> {
    return this._errors$.asObservable();
  }
  public connect(): void {
    if (this._status$.value === 'connecting' || this._status$.value === 'connected') {
      return;
    }

    this.shouldReconnect = true;
    this._status$.next('connecting');
    this.createWebSocket();
  }

  public disconnect(): void {
    this.shouldReconnect = false;
    this.clearReconnectTimer();
    this.clearConnectionTimeout();

    const currentStatus = this._status$.value;

    if (
      currentStatus === 'connected' ||
      currentStatus === 'connecting' ||
      currentStatus === 'reconnecting'
    ) {
      if (this.socket) {
        this._status$.next('disconnecting');
        this.socket.close();
      } else {
        this._status$.next('disconnected');
      }
    } else {
      this._status$.next('disconnected');
    }
  }

  reconnect(): void {
    if (this.shouldReconnect) {
      this._status$.next('reconnecting');
      this.scheduleReconnection();
    } else {
      this._status$.next('disconnected');
    }
  }

  public send(data: string | ArrayBuffer | Blob): void {
    if (
      this._status$.value === 'connected' &&
      this.socket?.readyState === 1 // WebSocket.OPEN
    ) {
      try {
        logger.debug(
          `[WebSocketConnectionManager] Sending message:\n${JSON.stringify(
            JSON.parse(data as string),
            null,
            2
          )}`
        );
      } catch {
        logger.warn(
          // eslint-disable-next-line @typescript-eslint/restrict-template-expressions, @typescript-eslint/no-base-to-string
          `[WebSocketConnectionManager] Sending non-JSON message:\n${data}`
        );
      }
      this.socket.send(data);
    } else {
      this.messageQueue.push(data);
    }
  }

  private createWebSocket(): void {
    try {
      this.socket = new this.WebSocketConstructor(this.endpoint);
      this.setupWebSocketListeners();
      this.startConnectionTimeout();
    } catch (error) {
      const err =
        error instanceof Error ? error : new UnexpectedError('Failed to create WebSocket');
      this._errors$.next(err);
      this.handleConnectionError();
    }
  }

  private setupWebSocketListeners(): void {
    if (!this.socket) return;

    const openListener = () => this.handleOpen();
    const closeListener = (event: CloseEvent) => this.handleClose(event);
    const errorListener = () => this.handleError();
    const messageListener = (event: MessageEvent) => this.handleMessage(event);

    this.socket.removeEventListener('open', openListener);
    // @ts-expect-error -- Ignore ---
    this.socket.addEventListener('close', closeListener);
    this.socket.addEventListener('error', errorListener);
    // @ts-expect-error -- Ignore ---
    this.socket.addEventListener('message', messageListener);

    this.socket.addEventListener('open', openListener);
    // @ts-expect-error -- Ignore ---
    this.socket.addEventListener('close', closeListener);
    this.socket.addEventListener('error', errorListener);
    // @ts-expect-error -- Ignore ---
    this.socket.addEventListener('message', messageListener);
  }

  private handleOpen(): void {
    this.clearConnectionTimeout();
    this._status$.next('connected');
    this.currentReconnectDelay = this.reconnectDelayMin;
    this.flushMessageQueue();
  }

  private handleClose(_event: CloseEvent): void {
    this.clearConnectionTimeout();

    if (this.shouldReconnect) {
      this._status$.next('reconnecting');
      this.scheduleReconnection();
    } else {
      this._status$.next('disconnected');
    }
  }

  private handleError(): void {
    const error = new WebSocketConnectionError('WebSocket connection error');
    this._errors$.next(error);
    this.handleConnectionError();
  }

  private handleMessage(event: MessageEvent): void {
    try {
      logger.debug(
        `[WebSocketConnectionManager] Received message:\n${JSON.stringify(
          // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
          JSON.parse(event.data),
          null,
          2
        )}`
      );
    } catch {
      logger.warn(`[WebSocketConnectionManager] Received non-JSON message:\n${event.data}`);
    }
    this._incomingMessages$.next(event);
  }

  private handleConnectionError(): void {
    this.reconnect();
  }

  private scheduleReconnection(): void {
    this.clearReconnectTimer();

    this.reconnectTimer = setTimeout(() => {
      if (this.shouldReconnect) {
        this._status$.next('connecting');
        this.createWebSocket();
        this.increaseReconnectDelay();
      }
    }, this.currentReconnectDelay);
  }

  private increaseReconnectDelay(): void {
    this.currentReconnectDelay = Math.min(this.currentReconnectDelay * 2, this.reconnectDelayMax);
  }

  private startConnectionTimeout(): void {
    this.clearConnectionTimeout();

    this.connectionTimeoutTimer = setTimeout(() => {
      if (this._status$.value === 'connecting') {
        const error = new WebSocketTimeoutError('WebSocket connection timeout');
        this._errors$.next(error);

        if (this.socket) {
          this.socket.close();
        }
      }
    }, this.connectionTimeout);
  }

  private clearConnectionTimeout(): void {
    if (this.connectionTimeoutTimer) {
      clearTimeout(this.connectionTimeoutTimer);
      this.connectionTimeoutTimer = undefined;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
  }

  private flushMessageQueue(): void {
    while (this.messageQueue.length > 0 && this.socket?.readyState === 1) {
      const message = this.messageQueue.shift();
      if (message !== undefined) {
        this.socket.send(message);
      }
    }
  }
}
