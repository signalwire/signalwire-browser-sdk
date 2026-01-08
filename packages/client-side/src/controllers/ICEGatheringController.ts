import { filter, map, tap, withLatestFrom } from 'rxjs';

import { Destroyable } from '../behaviors/Destroyable';
import {
  DEFAULT_ICE_CANDIDATE_TIMEOUT_MS,
  DEFAULT_ICE_GATHERING_TIMEOUT_MS
} from '../core/constants';
import { isValidLocalDescription } from '../helpers/SDPHelper';
import { getLogger } from '../utils/logger';

import type { Observable } from 'rxjs';

const logger = getLogger();

export interface ICEGatheringControllerOptions {
  iceCandidateTimeout?: number;
  iceGatheringTimeout?: number;
  relayOnly?: boolean;
}

export interface ICECandidateState {
  state: 'gathering' | 'complete' | 'timeout';
  validSDP: boolean;
}

export class ICEGatheringController extends Destroyable {
  private iceCandidateTimeout: number;
  private iceGatheringTimeout: number;
  private iceCandidateTimer?: ReturnType<typeof setTimeout>;
  private iceGatheringTimer?: ReturnType<typeof setTimeout>;
  private relayOnly: boolean;

  // Event handlers (bound to this instance)
  private onicegatheringstatechangeHandler = () => {
    const { iceGatheringState } = this.peerConnection;
    logger.debug(`[ICEGatheringController] ICE gathering state changed to: ${iceGatheringState}`);

    if (iceGatheringState === 'complete') {
      this.handleICEGatheringComplete();
    }
  };
  private onicecandidateHandler = (event: RTCPeerConnectionIceEvent) => {
    logger.debug('[ICEGatheringController] ICE candidate event received:', event.candidate);
    this.removeTimer('iceCandidateTimer');

    if (event.candidate) {
      this.iceCandidateTimer = setTimeout(() => {
        if (this.peerConnection.iceGatheringState !== 'complete') {
          logger.warn('[ICEGatheringController] ICE candidate timeout, using current SDP');
          this.handleICECandidateTimeout();
        }
      }, this.iceCandidateTimeout);
    } else {
      logger.debug('[ICEGatheringController] ICE gathering completed: null candidate received');

      if (this.peerConnection.iceGatheringState !== 'complete') {
        logger.debug(
          '[ICEGatheringController] ICE gathering not completed after empty candidate, setting short timeout'
        );
        this.removeTimer('iceGatheringTimer');
        this.iceGatheringTimer = setTimeout(() => {
          if (this.peerConnection.iceGatheringState !== 'complete') {
            logger.warn(
              '[ICEGatheringController] ICE gathering timeout after completion handler, using current SDP'
            );
            this.handleICEGatheringTimeout();
          }
        }, this.iceGatheringTimeout / 10);
      }
    }
  };

  private _iceCandidatesState = this.createBehaviorSubject<ICECandidateState>({
    state: 'gathering',
    validSDP: false
  });
  constructor(
    private peerConnection: RTCPeerConnection,
    private peerConnectionControllerNegotiating$: Observable<boolean>,
    options: ICEGatheringControllerOptions = {}
  ) {
    super();
    this.iceCandidateTimeout = options.iceCandidateTimeout ?? DEFAULT_ICE_CANDIDATE_TIMEOUT_MS;
    this.iceGatheringTimeout = options.iceGatheringTimeout ?? DEFAULT_ICE_GATHERING_TIMEOUT_MS;
    this.relayOnly = options.relayOnly ?? false;
    // Setup ICE candidate handling
    this.peerConnection.removeEventListener('icecandidate', this.onicecandidateHandler);
    this.peerConnection.addEventListener('icecandidate', this.onicecandidateHandler);

    // Setup ICE gathering state change handling
    this.peerConnection.removeEventListener(
      'icegatheringstatechange',
      this.onicegatheringstatechangeHandler
    );
    this.peerConnection.addEventListener(
      'icegatheringstatechange',
      this.onicegatheringstatechangeHandler
    );
    this.subscribeTo(
      this.peerConnectionControllerNegotiating$.pipe(filter((isNegotiaging) => isNegotiaging)),
      (isNegotiaging) => {
        if (isNegotiaging) {
          this.iceGatheringTimer = setTimeout(() => {
            if (this.peerConnection.iceGatheringState !== 'complete') {
              logger.warn('[ICEGatheringController] ICE gathering timeout, using current SDP');
              this.handleICEGatheringTimeout();
            }
          }, this.iceGatheringTimeout);
        }
      }
    );
  }

  public get iceCandidatesState(): Observable<ICECandidateState> {
    return this._iceCandidatesState.pipe(
      withLatestFrom(this.peerConnectionControllerNegotiating$),
      filter(([_, isNegotiating]) => isNegotiating),
      map(([state, _]) => state),
      tap(() => {
        this.clearAllTimers();
      })
    );
  }

  public get hasValidLocalDescriptionSDP(): boolean {
    const sdp = this.peerConnection.localDescription?.sdp;
    return isValidLocalDescription(sdp ?? '');
  }

  public get isRelayOnly(): boolean {
    return this.relayOnly;
  }

  public setRelayOnly(value: boolean): void {
    this.relayOnly = value;
  }

  private handleICEGatheringComplete(): void {
    logger.debug('[ICEGatheringController] Handling ICE gathering complete');

    logger.debug(
      `[ICEGatheringController] Checking ICE gathering state: ${this.peerConnection.iceGatheringState}`
    );
    const isIceGatheringStateComplete = this.peerConnection.iceGatheringState === 'complete';

    logger.debug('[ICEGatheringController] ICE gathering complete');

    if (isIceGatheringStateComplete) {
      this._iceCandidatesState.next({
        state: 'complete',
        validSDP: this.hasValidLocalDescriptionSDP
      });
    }
  }

  private handleICEGatheringTimeout(): void {
    this.removeTimer('iceGatheringTimer');

    const validSDP = this.hasValidLocalDescriptionSDP;
    if (validSDP) {
      logger.debug('[ICEGatheringController] Local SDP is valid');
      this._iceCandidatesState.next({
        state: 'timeout',
        validSDP: validSDP
      });
    } else {
      logger.debug('### ICE gathering timeout\n', this.peerConnection.localDescription?.sdp);
    }
  }

  public handleICECandidateTimeout(): void {
    if (this.iceCandidateTimer) {
      this.removeTimer('iceCandidateTimer');
    }

    logger.warn('[ICEGatheringController] ICE candidate timeout');

    const validSDP = this.hasValidLocalDescriptionSDP;
    if (!validSDP && !this.relayOnly) {
      this.restartICEGatheringWithRelayOnly();
    } else {
      logger.debug('[ICEGatheringController] Using current SDP due to ICE candidate timeout');
      this._iceCandidatesState.next({
        state: 'timeout',
        validSDP: validSDP
      });
    }
  }

  public restartICEGatheringWithRelayOnly(): void {
    logger.debug('[ICEGatheringController] Restarting ICE gathering with relay-only candidates');
    this.relayOnly = true;
    this.peerConnection.setConfiguration({
      ...this.peerConnection.getConfiguration(),
      iceTransportPolicy: 'relay'
    });
    if (!(this.peerConnection.connectionState === 'connected')) {
      this.peerConnection.restartIce();
    }
  }

  public removeTimer(timer: 'iceGatheringTimer' | 'iceCandidateTimer'): void {
    if (this[timer]) {
      clearTimeout(this[timer]);
      this[timer] = undefined;
    }
  }

  private clearAllTimers(): void {
    this.removeTimer('iceGatheringTimer');
    this.removeTimer('iceCandidateTimer');
  }

  public removeEventListeners(): void {
    this.peerConnection.removeEventListener(
      'icegatheringstatechange',
      this.onicegatheringstatechangeHandler
    );
    this.peerConnection.removeEventListener('icecandidate', this.onicecandidateHandler);
  }

  public destroy(): void {
    logger.debug('[ICEGatheringController] Destroying ICEGatheringController');
    this.clearAllTimers();
    this.removeEventListeners();
    super.destroy();
  }
}
