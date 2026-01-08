/* eslint-disable max-lines */
import {
  auditTime,
  defer,
  exhaustMap,
  filter,
  from,
  map,
  shareReplay,
  switchMap,
  takeUntil,
  tap,
  skipWhile,
  merge
} from 'rxjs';
import { v4 as uuid } from 'uuid';

import { DeviceController } from './DeviceController';
import { ICEGatheringController } from './ICEGatheringController';
import { LocalStreamController } from './LocalStreamController';
import { TransceiverController } from './TransceiverController';
import { Destroyable } from '../behaviors/Destroyable';
import { DependencyContainer } from '../containers/DependencyContainer';
import { PreferencesContainer } from '../containers/PreferencesContainer';
import { DependencyError } from '../core';
import { isValidLocalDescription } from '../helpers/SDPHelper';
import { filterNull } from '../operators';
import { getLogger } from '../utils/logger';

import type { RTCPeerConnectionPropose, RTCPeerConnectionType } from '../core/interfaces';
import type { Observable } from 'rxjs';

const logger = getLogger();

export interface MediaOptions {
  audio?: boolean;
  video?: boolean;
  inputAudioDeviceConstraints?: MediaTrackConstraints;
  inputVideoDeviceConstraints?: MediaTrackConstraints;
  inputAudioStream?: MediaStream;
  inputVideoStream?: MediaStream;
  receiveAudio?: boolean;
  receiveVideo?: boolean;
}
export interface RTCPeerConnectionControllerOptions extends MediaOptions {
  callId?: string;

  WebRTCPeerConnectionConstructor?: typeof RTCPeerConnection;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  getDisplayMedia?: (options: DisplayMediaStreamOptions) => Promise<MediaStream>;
  rtcConfiguration?: RTCConfiguration;
  simulcast?: boolean;
  sfu?: boolean;
  msStreamsNumber?: number;
  propose: RTCPeerConnectionPropose;
  iceServers?: RTCIceServer[];
  disableUdpIceServers?: boolean;
  relayOnly?: boolean;
  iceCandidateTimeout?: number;
  iceGatheringTimeout?: number;
}

export type RTCPeerConnectionControllerOptionsPartial = Partial<RTCPeerConnectionControllerOptions>;

export interface UpdateSDPStatusParams {
  status: 'received' | 'sent' | 'failed';
  sdp?: string;
}

export class RTCPeerConnectionController extends Destroyable {
  public readonly id: string;
  public firstSDPExchangeCompleted = false;
  public sdpInit?: RTCSessionDescriptionInit;
  private negotiationNeeded$ = this.createSubject<void>();
  private deviceController = new DeviceController();
  private localStreamController: LocalStreamController;
  // Transceiver controller - initialized lazily when peerConnection is created
  private transceiverController?: TransceiverController;
  public readonly localDescription$: Observable<RTCSessionDescription | null> = defer(() =>
    from(this.init())
  ).pipe(
    switchMap(() =>
      // Wait for ICE negotiation before emitting localDescription
      this.iceGatheringController.iceCandidatesState.pipe(
        filter((iceCandidateState) => iceCandidateState.state !== 'gathering'),
        tap(() => {
          this.negotiationEnded();
        }),
        // Only emit when signaling state is 'have-local-offer'
        filter(() => this.shouldEmitLocalDescription),
        map(() => this.peerConnection?.localDescription),
        filterNull(),
        tap((desc) => {
          if (desc.type === 'answer') {
            // Once the answer is emitted, switch type to offer for future negotiations
            this._type = 'offer';
          }
        })
      )
    ),
    shareReplay(1),
    takeUntil(this.destroyed$)
  );
  public peerConnection?: RTCPeerConnection;
  private initPromise?: Promise<void>;
  private connectionTimeout = 3_000;
  private connectionTimer?: ReturnType<typeof setTimeout>;
  private oniceconnectionstatechangeHandler = () => {
    if (this.peerConnection) {
      const { iceConnectionState } = this.peerConnection;
      logger.debug(
        `[RTCPeerConnectionController] ICE connection state changed to: ${iceConnectionState}`
      );
      this._iceConnectionState$.next(this.peerConnection.iceConnectionState);
    }
  };
  private onconnectionstatechangeHandler = () => {
    if (this.peerConnection) {
      const { connectionState } = this.peerConnection;
      logger.debug(`[RTCPeerConnectionController] Connection state changed to: ${connectionState}`);
      if (connectionState === 'connected') {
        this.removeConnectionTimer();
      }
      this._connectionState$.next(this.peerConnection.connectionState);
    }
  };
  private onsignalingstatechangeHandler = () => {
    logger.debug(
      `[RTCPeerConnectionController] Signaling state changed to: ${this.peerConnection?.signalingState}`
    );
  };
  private onicegatheringstatechangeHandler = () => {
    if (this.peerConnection) {
      this._iceGatheringState$.next(this.peerConnection.iceGatheringState);
    }
  };
  private onnegotiationneededHandler = (event: unknown) => {
    logger.debug('[RTCPeerConnectionController] Negotiation needed event received.', event);
    this.negotiationNeeded$.next();
  };
  private updateSelectedInputDevice = async (
    kind: 'audio' | 'video',
    deviceInfo: MediaDeviceInfo | null
  ): Promise<void> => {
    try {
      const { localStream } = this;
      if (!localStream) {
        logger.warn(
          '[RTCPeerConnectionController] No local stream available to update input device.'
        );
        return;
      }

      logger.debug(
        `[RTCPeerConnectionController] Updating selected ${kind} input device:`,
        localStream.getTracks()
      );
      // Stop existing audio tracks
      const track = localStream.getTracks().find((track: MediaStreamTrack) => track.kind === kind);

      if (track) {
        this.transceiverController?.stopTrackSender(kind);
        this.localStream?.removeTrack(track);
        logger.debug(
          `[RTCPeerConnectionController] Stopped existing ${kind} track: ${track.id}`,
          localStream.getTracks()
        );

        if (!deviceInfo) {
          logger.debug(`[RTCPeerConnectionController] ${kind} input device selected: none`);
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          [kind]: {
            ...track.getConstraints(),
            ...DependencyContainer.instance.deviceController.deviceInfoToConstraints(deviceInfo)
          }
        });

        const streamTrack = stream.getTracks().find((t) => t.kind === kind);

        if (streamTrack) {
          logger.debug(`[RTCPeerConnectionController] Adding new ${kind} track: ${streamTrack.id}`);
          this.localStream?.addTrack(streamTrack);
          await this.transceiverController?.replaceSenderTrack(kind, streamTrack);
          logger.debug(
            `[RTCPeerConnectionController] Added new ${kind} track: ${streamTrack.id}`,
            this.localStream?.getTracks()
          );
        }
      }

      logger.debug(
        `[RTCPeerConnectionController] ${kind} input device selected:`,
        deviceInfo?.label
      );
    } catch (error) {
      logger.error(`[RTCPeerConnectionController] Failed to select ${kind} input device:`, error);
      this._errors$.next(error as Error);
      throw error;
    }
  };
  private _isNegotiating = this.createBehaviorSubject<boolean>(false);
  private _iceGatheringController?: ICEGatheringController;
  private _memberId: string | null = null;
  private _type: RTCPeerConnectionType;
  // Observable state streams - exposed as public observables
  private _iceConnectionState$ = this.createReplaySubject<RTCIceConnectionState>(1);
  private _connectionState$ = this.createReplaySubject<RTCPeerConnectionState>(1);
  private _signalingState$ = this.createReplaySubject<RTCSignalingState>(1);
  private _iceGatheringState$ = this.createReplaySubject<RTCIceGatheringState>(1);
  // Error stream
  private _errors$ = this.createSubject<Error>();
  // ICE candidates stream
  private _iceCandidates$ = this.createReplaySubject<RTCIceCandidate[]>(1);
  // Initialization state
  private _initialized$ = this.createReplaySubject<boolean>(1);
  // Remote description
  private _remoteDescription$ = this.createReplaySubject<RTCSessionDescription | null>(1);
  private _remoteStream$ = this.createBehaviorSubject<MediaStream | null>(null);
  constructor(
    protected options: RTCPeerConnectionControllerOptionsPartial = {},
    remoteSessionDescription?: string
  ) {
    super();
    this.id = options.callId ?? uuid();
    this._type = remoteSessionDescription ? 'answer' : 'offer';

    this.sdpInit = remoteSessionDescription
      ? {
          type: 'offer',
          sdp: remoteSessionDescription
        }
      : undefined;
    this.options = {
      // TODO create instance getters for these preferences
      receiveAudio: options.receiveAudio ?? PreferencesContainer.instance.receiveAudio,
      receiveVideo: options.receiveVideo ?? PreferencesContainer.instance.receiveVideo,
      ...options
    };

    // Initialize the local stream controller
    this.localStreamController = new LocalStreamController({
      propose: this.propose,
      inputAudioStream: this.options.inputAudioStream,
      inputVideoStream: this.options.inputVideoStream,
      inputAudioDeviceConstraints: this.inputAudioDeviceConstraints,
      inputVideoDeviceConstraints: this.inputVideoDeviceConstraints,
      getUserMedia: async (constraints: MediaStreamConstraints) => this.getUserMedia(constraints),
      getDisplayMedia: async (options: DisplayMediaStreamOptions) => this.getDisplayMedia(options)
    });

    if (PreferencesContainer.instance.enableDeviceMonitoring) {
      this.deviceController.enableDeviceMonitoring();
    }
  }

  private get iceGatheringController(): ICEGatheringController {
    if (!this._iceGatheringController) {
      throw new DependencyError('ICEGatheringController is not initialized');
    }
    return this._iceGatheringController;
  }

  private get shouldEmitLocalDescription(): boolean {
    if (!this.peerConnection) {
      return false;
    }

    const { localDescription, signalingState, iceGatheringState } = this.peerConnection;

    if (
      !localDescription ||
      !(iceGatheringState === 'complete' || isValidLocalDescription(localDescription.sdp))
    ) {
      return false;
    }

    return (
      (localDescription.type === 'offer' && signalingState === 'have-local-offer') ||
      (localDescription.type === 'answer' && signalingState === 'stable')
    );
  }

  private removeConnectionTimer(): void {
    if (this.connectionTimer) {
      clearTimeout(this.connectionTimer);
      this.connectionTimer = undefined;
    }
  }

  public setMemberId(memberId: string | null): void {
    this._memberId = memberId;
  }

  public get memberId(): string | null {
    return this._memberId;
  }

  public stopTrackSender(
    kind: 'audio' | 'video' | 'both',
    options = { updateTransceiverDirection: false }
  ): void {
    this.transceiverController?.stopTrackSender(kind, options);
  }

  public get isNegotiating$(): Observable<boolean> {
    return this._isNegotiating.asObservable();
  }

  public get isNegotiating(): boolean {
    return this._isNegotiating.value;
  }

  public updateMediaDevicesOptions(options: MediaOptions): void {
    this.options = {
      ...this.options,
      ...options
    };
  }

  public get iceGatheringState$(): Observable<RTCIceGatheringState> {
    return this._iceGatheringState$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  public get mediaTrackEnded$(): Observable<MediaStreamTrack> {
    return this.localStreamController.mediaTrackEnded$.pipe(takeUntil(this.destroyed$));
  }

  public get errors$(): Observable<Error> {
    return this._errors$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  public get iceCandidates$(): Observable<RTCIceCandidate[]> {
    return this._iceCandidates$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  public get initialized$(): Observable<boolean> {
    return this._initialized$.asObservable().pipe(
      filter((initialized) => initialized),
      takeUntil(this.destroyed$)
    );
  }

  public get remoteDescription$(): Observable<RTCSessionDescription | null> {
    return this._remoteDescription$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  public get localStream$(): Observable<MediaStream | null> {
    return this.localStreamController.localStream$.pipe(takeUntil(this.destroyed$));
  }

  public get remoteStream$(): Observable<MediaStream | null> {
    return this._remoteStream$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  public get localAudioTracks$(): Observable<MediaStreamTrack[]> {
    return this.localStreamController.localAudioTracks$.pipe(takeUntil(this.destroyed$));
  }

  public get localVideoTracks$(): Observable<MediaStreamTrack[]> {
    return this.localStreamController.localVideoTracks$.pipe(takeUntil(this.destroyed$));
  }

  public get iceConnectionState$(): Observable<RTCIceConnectionState> {
    return this._iceConnectionState$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  public get connectionState$(): Observable<RTCPeerConnectionState> {
    return this._connectionState$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  public get signalingState$(): Observable<RTCSignalingState> {
    return this._signalingState$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  public get type(): RTCPeerConnectionType {
    return this._type;
  }

  public get propose(): RTCPeerConnectionPropose {
    return this.options.propose ?? 'main';
  }

  public get isAdditionalDevice(): boolean {
    return this.propose === 'additional-device';
  }

  public get isMainDevice(): boolean {
    return this.propose === 'main';
  }

  public get isScreenShare(): boolean {
    return this.propose === 'screenshare';
  }

  protected get iceServers(): RTCIceServer[] {
    if (!this.options.disableUdpIceServers) {
      return this.options.iceServers ?? [];
    }
    const tcpTransportParam = 'transport=tcp';

    // When disabling UDP, keep only URLs that explicitly specify transport=tcp
    // URLs without a transport parameter default to UDP and should be filtered out
    return (this.options.iceServers ?? []).map((server) => {
      const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
      return {
        ...server,
        urls: urls.filter((url) => url.includes(tcpTransportParam))
      } as RTCIceServer;
    });
  }

  private get rtcConfiguration(): RTCConfiguration {
    // Destructure to exclude iceServers from options spread, since we use the filtered this.iceServers
    const { iceServers: _iceServers, ...restOptions } = this.options;
    return {
      bundlePolicy: 'max-compat',
      iceCandidatePoolSize: 10,
      iceServers: this.iceServers,
      iceTransportPolicy: this.options.relayOnly ? 'relay' : 'all',
      //@ts-expect-error -- Ignore ---
      sdpSemantics: 'unified-plan',
      ...restOptions
    };
  }

  private get receiveVideo(): boolean {
    return Boolean(this.options.receiveVideo);
  }

  private get receiveAudio(): boolean {
    return Boolean(this.options.receiveAudio);
  }

  public get localStream(): MediaStream | null {
    return this.localStreamController.localStream;
  }

  public get remoteStream(): MediaStream | null {
    return this._remoteStream$.value;
  }

  private get inputAudioDeviceConstraints(): MediaTrackConstraints {
    return {
      ...{ audio: this.options.audio },
      ...this.options.inputAudioDeviceConstraints,
      ...this.deviceController.selectedAudioInputDeviceConstraints
    };
  }

  private get inputVideoDeviceConstraints(): MediaTrackConstraints {
    return {
      ...{ video: this.options.video },
      ...this.options.inputVideoDeviceConstraints,
      ...this.deviceController.selectedVideoInputDeviceConstraints
    };
  }

  private get WebRTCPeerConnectionConstructor(): typeof RTCPeerConnection {
    return this.options.WebRTCPeerConnectionConstructor ?? RTCPeerConnection;
  }

  private get offerOptions(): RTCOfferOptions {
    const options: RTCOfferOptions = {
      // TODO iceRestart:
    };
    switch (this.propose) {
      case 'screenshare':
      case 'additional-device':
        return {
          ...options,
          offerToReceiveAudio: false,
          offerToReceiveVideo: false
        };
      case 'main':
      default:
        return {
          ...options,
          offerToReceiveAudio: true,
          offerToReceiveVideo: Boolean(this.inputVideoDeviceConstraints)
        };
    }
  }

  private get answerOptions(): RTCAnswerOptions {
    // Currently no specific answer options
    return {};
  }

  /**
   * Initialize the RTCPeerConnection and setup event listeners.
   * Called automatically when localDescription$ is subscribed to (deferred pattern).
   * Uses Promise memoization to ensure initialization only happens once,
   * even if called concurrently.
   */
  private async init(): Promise<void> {
    this.initPromise ??= this.doInit();
    return this.initPromise;
  }

  /**
   * Internal initialization implementation.
   * Should only be called via init() to ensure single execution.
   */
  private async doInit(): Promise<void> {
    try {
      this.setupPeerConnection();

      this.subscribeTo(
        this.negotiationNeeded$.pipe(
          auditTime(0), //When updating multiple tracks, batches all the events together
          exhaustMap(async () => this.startNegotiation()) // Ignore new events while negotiation is ongoing
        ),
        {
          next: () => {
            logger.debug('[RTCPeerConnectionController] Start Negotiation completed successfully');
          },
          error: (error) => {
            logger.error('[RTCPeerConnectionController] Start Negotiation error:', error);
            this._errors$.next(error as Error);
          }
        }
      );

      this.subscribeTo(
        merge(
          DependencyContainer.instance.deviceController.selectedAudioInputDevice$.pipe(
            map((deviceInfo) => ['audio', deviceInfo] as const)
          ),
          DependencyContainer.instance.deviceController.selectedVideoInputDevice$.pipe(
            map((deviceInfo) => ['video', deviceInfo] as const)
          )
        ).pipe(
          // we only want to react to changes after the localstream is created
          // before that the device selection is handle int the localstream creation
          skipWhile(() => !this.localStreamController.localStream)
        ),
        async ([kind, deviceInfo]) => {
          logger.debug(`[RTCPeerConnectionController] Selected input device changed for:`, {
            kind,
            deviceInfo
          });
          await this.updateSelectedInputDevice(kind, deviceInfo);
        }
      );

      await this.setupTrackHandling();

      this._initialized$.next(true);

      // Start answer negotiation
      if (this.type === 'answer' && this.sdpInit) {
        this.setupEventListeners();
        await this.handleOfferReceived();
      }
    } catch (error) {
      logger.error('[RTCPeerConnectionController] Initialization error:', error);
      this._errors$.next(error as Error);
      this.destroy();
    }
  }

  private setupPeerConnection() {
    this.peerConnection = new this.WebRTCPeerConnectionConstructor(this.rtcConfiguration);
    this.peerConnection.addEventListener('negotiationneeded', this.onnegotiationneededHandler);
    this._iceGatheringController = new ICEGatheringController(
      this.peerConnection,
      this.isNegotiating$,
      {
        iceCandidateTimeout: this.options.iceCandidateTimeout,
        iceGatheringTimeout: this.options.iceGatheringTimeout,
        relayOnly: this.options.relayOnly
      }
    );

    // Initialize the transceiver controller
    this.transceiverController = new TransceiverController({
      peerConnection: this.peerConnection,
      propose: this.propose,
      simulcast: this.options.simulcast,
      sfu: this.options.sfu,
      msStreamsNumber: this.options.msStreamsNumber,
      receiveAudio: this.receiveAudio,
      receiveVideo: this.receiveVideo,
      localStreamController: this.localStreamController,
      getInputAudioDeviceConstraints: () => this.inputAudioDeviceConstraints,
      getInputVideoDeviceConstraints: () => this.inputVideoDeviceConstraints,
      getUserMedia: async (constraints: MediaStreamConstraints) => this.getUserMedia(constraints)
    });
  }

  private async startNegotiation() {
    if (this.isNegotiating) {
      logger.debug('[RTCPeerConnectionController] Negotiation already in progress, skipping.');
      return;
    }

    this.setupEventListeners();

    if (this.type === 'answer') {
      logger.debug(
        '[RTCPeerConnectionController] This is an answer type still, skipping offer creation.'
      );
      return;
    }

    this._isNegotiating.next(true);
    logger.debug('[RTCPeerConnectionController] Starting negotiation.');

    try {
      const { offerOptions } = this;
      logger.debug('[RTCPeerConnectionController] Creating offer with options:', offerOptions);
      await this.createOffer(offerOptions);
    } catch (error) {
      logger.error('[RTCPeerConnectionController] Error during negotiation:', error);
      this._errors$.next(error as Error);
    }
  }

  /**
   * Create an SDP offer and set it as local description.
   */
  private async createOffer(options?: RTCOfferOptions): Promise<void> {
    if (!this.peerConnection) {
      throw new DependencyError('RTCPeerConnection is not initialized');
    }

    const offer = await this.peerConnection.createOffer(options);
    await this.setLocalDescription(offer);

    // Note: localDescription will be emitted by setupEventListeners initial emission
    // and updated when ICE gathering state changes
  }

  public async updateAnswerStatus({ status, sdp }: UpdateSDPStatusParams): Promise<void> {
    let readyToConnect = status !== 'failed';

    try {
      if (status === 'received' && sdp) {
        logger.debug('[RTCPeerConnectionController] Received answer SDP:', sdp);
        await this._setRemoteDescription({
          type: 'answer',
          sdp
        });
      }
    } catch (error) {
      logger.error('[RTCPeerConnectionController] Error updating answer status:', error);
      readyToConnect = false;
    } finally {
      if (readyToConnect) {
        this.readyToConnect();
      } else {
        this.iceGatheringController.restartICEGatheringWithRelayOnly();
      }
    }
  }

  public async updateOfferStatus({ status, sdp }: UpdateSDPStatusParams): Promise<void> {
    switch (status) {
      case 'received':
        this._type = 'answer';
        this.sdpInit = {
          type: 'offer',
          sdp: sdp
        };
        await this.handleOfferReceived();
        break;
      case 'failed':
        // TODO: Handle failed offer case if needed
        break;
      case 'sent':
      default:
      // No action needed for sent offers
    }
  }

  private async handleOfferReceived() {
    if (!this.sdpInit) {
      throw new DependencyError('SDP initialization parameters are not set');
    }

    this._isNegotiating.next(true);
    await this._setRemoteDescription(this.sdpInit);

    const { answerOptions } = this;
    logger.debug('[RTCPeerConnectionController] Creating answer with options:', answerOptions);
    await this.createAnswer(answerOptions);
  }

  private readyToConnect() {
    this.firstSDPExchangeCompleted = true;
    this.connectionTimer = setTimeout(() => {
      this.removeConnectionTimer();
      if (this.peerConnection?.connectionState !== 'connected') {
        logger.debug(
          '[RTCPeerConnectionController] Connection timeout, restarting ICE gathering with relay only.'
        );
        this.iceGatheringController.restartICEGatheringWithRelayOnly();
      }
    }, this.connectionTimeout);
  }

  private async setRemoteDescriptionBefore(sdp: string = ''): Promise<string> {
    // TODO use the options hooks
    return Promise.resolve(sdp);
  }
  protected async setLocalDescription(params: RTCSessionDescriptionInit): Promise<void> {
    const finalLocal = await this.setLocalDescriptionBefore(params.sdp);
    return this.peerConnection?.setLocalDescription({
      ...params,
      sdp: finalLocal
    });
  }
  async setLocalDescriptionBefore(sdp: string = ''): Promise<string> {
    // TODO use the options hooks
    return Promise.resolve(sdp);
  }
  /**
   * Create an SDP answer and set it as local description.
   */
  private async createAnswer(options?: RTCAnswerOptions): Promise<void> {
    if (!this.peerConnection) {
      throw new DependencyError('RTCPeerConnection is not initialized');
    }

    const answer = await this.peerConnection.createAnswer(options);
    await this.setLocalDescription(answer);
    // Note: localDescription will be emitted by setupEventListeners initial emission
    // and updated when ICE gathering state changes
  }
  /**
   * Setup event listeners on RTCPeerConnection for state changes.
   */
  private setupEventListeners(): void {
    if (!this.peerConnection) {
      throw new DependencyError('RTCPeerConnection is not initialized');
    }

    // Emit initial states from the actual RTCPeerConnection
    this._iceConnectionState$.next(this.peerConnection.iceConnectionState);
    this._connectionState$.next(this.peerConnection.connectionState);
    this._signalingState$.next(this.peerConnection.signalingState);
    this._iceGatheringState$.next(this.peerConnection.iceGatheringState);
    // Note: localDescription is NOT emitted here - it will be emitted when ICE gathering completes
    this._remoteDescription$.next(this.peerConnection.remoteDescription);

    this.peerConnection.removeEventListener(
      'icegatheringstatechange',
      this.onicegatheringstatechangeHandler
    );
    this.peerConnection.addEventListener(
      'icegatheringstatechange',
      this.onicegatheringstatechangeHandler
    );
    this.peerConnection.removeEventListener(
      'iceconnectionstatechange',
      this.oniceconnectionstatechangeHandler
    );
    this.peerConnection.addEventListener(
      'iceconnectionstatechange',
      this.oniceconnectionstatechangeHandler
    );

    // Signaling state changes
    this.peerConnection.removeEventListener(
      'connectionstatechange',
      this.onconnectionstatechangeHandler
    );
    this.peerConnection.addEventListener(
      'connectionstatechange',
      this.onconnectionstatechangeHandler
    );

    this.peerConnection.removeEventListener(
      'signalingstatechange',
      this.onsignalingstatechangeHandler
    );

    this.peerConnection.addEventListener(
      'signalingstatechange',
      this.onsignalingstatechangeHandler
    );
  }

  private negotiationEnded() {
    this._isNegotiating.next(false);
  }

  public restarIce(): void {
    this.peerConnection?.restartIce();
  }
  /**
   * Setup track handling for remote tracks.
   */
  private async setupTrackHandling(): Promise<void> {
    if (!this.peerConnection) {
      throw new DependencyError('RTCPeerConnection is not initialized');
    }

    await this.setupLocalTracks();

    await this.setupRemoteTracks();
  }
  private async setupLocalTracks(): Promise<void> {
    logger.debug('[RTCPeerConnectionController] Setting up local tracks/transceivers.');
    let { localStream } = this;
    logger.debug('[RTCPeerConnectionController] Current local stream:', localStream);
    if (!localStream) {
      try {
        localStream = await this.localStreamController.buildLocalStream();
      } catch (error) {
        logger.error('[RTCPeerConnectionController] Error building local stream:', error);
        this._errors$.next(error as Error);
      }
    }

    //TODO old media.disconnected event
    if (localStream) {
      logger.debug('[RTCPeerConnectionController] Local stream obtained:', localStream);
      if (this.transceiverController?.useAddStream ?? false) {
        logger.warn(
          '[RTCPeerConnectionController] Using deprecated addStream API to add local stream.'
        );
        //@ts-expect-error -- Ignore -- useAddStream checked if the deprecated API should be used
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        this.peerConnection?.addStream(localStream);
        // In case the browser doesn't fire negotiationneeded automatically
        if (!this.isNegotiating) {
          logger.debug(
            '[RTCPeerConnectionController] Forcing negotiationneeded after local tracks setup.'
          );
          this.negotiationNeeded$.next();
        }
        return;
      }

      for (const kind of ['audio', 'video']) {
        logger.debug(`[RTCPeerConnectionController] Setting up local ${kind} tracks.`);
        const tracks = (
          kind === 'audio' ? localStream.getAudioTracks() : localStream.getVideoTracks()
        ).map((track, index) => ({ index, track }));
        logger.debug(`[RTCPeerConnectionController] Found ${tracks.length} local ${kind} tracks.`);
        for (const { index, track } of tracks) {
          this.localStreamController.addTrackEndedListener(track);
          if (this.transceiverController?.useAddTransceivers ?? false) {
            logger.debug(
              `[RTCPeerConnectionController] Using addTransceiver for local ${kind} track:`,
              track.id
            );
            const transceivers =
              (kind === 'audio'
                ? this.transceiverController?.audioTransceivers
                : this.transceiverController?.videoTransceivers) ?? [];
            logger.debug(
              `[RTCPeerConnectionController] Existing ${kind} transceivers:`,
              transceivers
            );
            await this.transceiverController?.setupTransceiverSender(
              track,
              localStream,
              transceivers[index]
            );
          } else {
            logger.debug(
              `[RTCPeerConnectionController] Using addTrack for local ${kind} track:`,
              track.id
            );
            this.peerConnection?.addTrack(track, localStream);
          }
        }
      }
    }
  }
  private async getUserMedia(constraints: MediaStreamConstraints): Promise<MediaStream> {
    return (
      this.options.getUserMedia?.(constraints) ?? navigator.mediaDevices.getUserMedia(constraints)
    );
  }

  private async getDisplayMedia(options: DisplayMediaStreamOptions): Promise<MediaStream> {
    return (
      this.options.getDisplayMedia?.(options) ?? navigator.mediaDevices.getDisplayMedia(options)
    );
  }
  private async setupRemoteTracks(): Promise<void> {
    if (!this.peerConnection) {
      throw new DependencyError('RTCPeerConnection is not initialized');
    }
    this.peerConnection.ontrack = (event) => {
      logger.debug('[RTCPeerConnectionController] Remote track received:', event.track.kind);
      this._remoteStream$.next(event.streams[0]);
    };

    await this.transceiverController?.setupRemoteTransceivers(this.type);
  }

  public async restoreTrackSender(kind: 'audio' | 'video' | 'both'): Promise<void> {
    await this.transceiverController?.restoreTrackSender(kind);
  }
  /**
   * Add a local media track to the peer connection.
   * @param track - The MediaStreamTrack to add
   */
  public addLocalTrack(track: MediaStreamTrack): void {
    if (!this.peerConnection) {
      throw new DependencyError('RTCPeerConnection is not initialized');
    }

    try {
      // Add track to local stream controller
      const localStream = this.localStreamController.addTrack(track);

      // Add track to peer connection
      this.peerConnection.addTrack(track, localStream);

      logger.debug(`[RTCPeerConnectionController] ${track.kind} track added:`, track.id);
    } catch (error) {
      logger.error(`[RTCPeerConnectionController] Failed to add ${track.kind} track:`, error);
      this._errors$.next(error as Error);
      throw error;
    }
  }
  /**
   * Remove a local media track from the peer connection.
   * @param trackId - The ID of the track to remove
   */
  public removeLocalTrack(trackId: string): void {
    if (!this.peerConnection) {
      throw new DependencyError('RTCPeerConnection is not initialized');
    }

    const sender = this.peerConnection.getSenders().find((sender) => sender.track?.id === trackId);
    if (!sender) {
      logger.debug(`[RTCPeerConnectionController] track not found: ${trackId}`);
      return;
    }

    try {
      // Remove sender from peer connection
      this.peerConnection.removeTrack(sender);

      // Remove track from local stream controller
      this.localStreamController.removeTrack(trackId);

      logger.debug(`[RTCPeerConnectionController] ${sender.track?.kind} track removed:`, trackId);
    } catch (error) {
      logger.error(
        `[RTCPeerConnectionController] Failed to remove ${sender.track?.kind} track:`,
        error
      );
      this._errors$.next(error as Error);
      throw error;
    }
  }
  /**
   * Replace all existing media tracks with a new media  track.
   * Convenience method for single-track scenarios.
   * @param track - The MediaStreamTrack to set
   */
  public setLocalTrack(track: MediaStreamTrack): void {
    // Remove all existing media tracks
    const existingTracks = [
      ...(track.kind === 'audio'
        ? this.localStreamController.localAudioTracks
        : this.localStreamController.localVideoTracks)
    ];
    for (const existingTrack of existingTracks) {
      this.removeLocalTrack(existingTrack.id);
    }

    // Add the new track
    this.addLocalTrack(track);
  }
  public async updateSendersConstraints(
    kind: 'audio' | 'video',
    constraints?: MediaTrackConstraints
  ): Promise<void> {
    await this.transceiverController?.updateSendersConstraints(kind, constraints);
  }

  /**
   * Clean up resources and close the peer connection.
   * Completes all observables to prevent memory leaks.
   */
  public destroy(): void {
    logger.debug(
      `[RTCPeerConnectionController] Destroying RTCPeerConnectionController. ${this.propose}`
    );
    this.removeConnectionTimer();
    this.deviceController.destroy();
    this._iceGatheringController?.destroy();
    this.localStreamController.destroy();
    this.transceiverController?.destroy();

    // Close peer connection
    if (this.peerConnection) {
      this.stopRemoteTracks();
      this.removeAllListeners();
      this.peerConnection.close();
      this.peerConnection = undefined;
    }

    // Call parent destroy to clean up subscriptions and complete destroyed$
    super.destroy();
  }
  private removeAllListeners() {
    if (this.peerConnection) {
      this.peerConnection.removeEventListener(
        'icegatheringstatechange',
        this.onicegatheringstatechangeHandler
      );
      this.peerConnection.removeEventListener(
        'iceconnectionstatechange',
        this.oniceconnectionstatechangeHandler
      );
      this.peerConnection.removeEventListener(
        'connectionstatechange',
        this.onconnectionstatechangeHandler
      );
      this.peerConnection.removeEventListener(
        'signalingstatechange',
        this.onsignalingstatechangeHandler
      );
      this.peerConnection.removeEventListener('negotiationneeded', this.onnegotiationneededHandler);
    }
  }

  private stopRemoteTracks() {
    const remoteStream = this._remoteStream$.value;
    remoteStream?.getTracks().forEach((track: MediaStreamTrack) => {
      logger.debug(`[RTCPeerConnectionController] Stopping remote track: ${track.kind}`);
      track.stop();
    });
  }

  public get mediaDirections(): {
    audio: RTCRtpTransceiverDirection;
    video: RTCRtpTransceiverDirection;
  } {
    return (
      this.transceiverController?.getMediaDirections() ?? {
        audio: 'inactive',
        video: 'inactive'
      }
    );
  }
  protected async _setRemoteDescription(params: RTCSessionDescriptionInit): Promise<void> {
    if (!this.peerConnection) {
      throw new DependencyError('RTCPeerConnection is not initialized');
    }

    const finalRemote = await this.setRemoteDescriptionBefore(params.sdp);

    const answer: RTCSessionDescriptionInit = {
      ...params,
      sdp: finalRemote
    };
    logger.debug('[RTCPeerConnectionController] Setting remote description:', answer);
    return this.peerConnection.setRemoteDescription(answer);
  }
}
