/**
 * Type definitions for call-media components.
 *
 * Note: These types are defined locally to avoid TypeScript rootDir issues.
 * They match the types from src/core for compatibility.
 */

import type { Observable } from 'rxjs';

/**
 * Video position type matching src/core/RPCMessages/interfaces.ts
 */
export type VideoPosition =
  | 'auto'
  | `reserved-${number}`
  | `standard-${number}`
  | 'off-canvas'
  | 'playback';

/**
 * Layout layer interface matching src/core/RPCMessages/interfaces.ts
 */
export interface LayoutLayer {
  layer_index: number;
  z_index: number;
  member_id?: string;
  playing_file: boolean;
  position: VideoPosition;
  reservation: string;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Participant interface for call participants
 */
export interface Participant {
  id: string;
  name?: string;
  name$?: Observable<string>;
  audioMuted?: boolean;
  audioMuted$?: Observable<boolean>;
  videoMuted?: boolean;
  videoMuted$?: Observable<boolean>;
  mute?(): Promise<void>;
  unmute?(): Promise<void>;
  muteVideo?(): Promise<void>;
  unmuteVideo?(): Promise<void>;
  remove?(): Promise<void>;
}

/**
 * Call interface for web components
 * Simplified version matching the observables used by components
 */
export interface Call {
  self?: {
    id: string;
  };
  remoteStream$: Observable<MediaStream | null>;
  localStream$: Observable<MediaStream | null>;
  layoutLayers$: Observable<LayoutLayer[]>;
  participants$?: Observable<Participant[]>;
}

/**
 * Device info interface matching MediaDeviceInfo structure
 */
export interface DeviceInfo {
  deviceId: string;
  label: string;
  kind: 'audioinput' | 'audiooutput' | 'videoinput';
}

/**
 * DeviceController interface for observing device lists
 */
export interface DeviceController {
  audioInputDevices$: Observable<DeviceInfo[]>;
  videoInputDevices$: Observable<DeviceInfo[]>;
  audioOutputDevices$: Observable<DeviceInfo[]>;
  selectedAudioInputDevice$?: Observable<DeviceInfo | null>;
  selectedVideoInputDevice$?: Observable<DeviceInfo | null>;
  selectedAudioOutputDevice$?: Observable<DeviceInfo | null>;
  selectAudioInputDevice?: (device: DeviceInfo) => void;
  selectVideoInputDevice?: (device: DeviceInfo) => void;
  selectAudioOutputDevice?: (device: DeviceInfo) => void;
  getLocalStream?: () => Promise<MediaStream>;
}
