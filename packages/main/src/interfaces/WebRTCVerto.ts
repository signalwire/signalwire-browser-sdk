import type { VertoManager } from './VertoManager';
import type { RTCPeerConnectionController } from '../controllers/RTCPeerConnectionController';
import type { MediaDirections } from '../core/types/media.types';
import type { SignalingStatus } from '../managers/types/verto-manager.types';
import type { Observable } from 'rxjs';

/**
 * Extended interface for WebRTC Verto Manager
 * Includes WebRTC-specific state and peer connection management
 */
export interface WebRTCVerto extends VertoManager {
  readonly selfId$: Observable<string | null>;
  readonly selfId: string | null;
  readonly nodeId$: Observable<string | null>;
  readonly nodeId: string | null;
  readonly localStream$: Observable<MediaStream>;
  readonly localStream: MediaStream | null;
  readonly remoteStream$: Observable<MediaStream>;
  readonly remoteStream: MediaStream | null;
  readonly mediaDirections$: Observable<MediaDirections>;
  readonly mediaDirections: MediaDirections;
  readonly signalingStatus$: Observable<SignalingStatus>;
  readonly mainPeerConnection: RTCPeerConnectionController;
  bye(cause?: string): Promise<void>;
  sendDigits(dtmf: string): Promise<void>;
  hold(dtmf: string): Promise<void>;
  unhold(dtmf: string): Promise<void>;
  destroy(): void;
}
