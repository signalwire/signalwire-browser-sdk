/**
 * Type definitions for call-media components.
 *
 * Call and LayoutLayer types are imported from the SDK.
 * Other types are defined locally for web-component specific needs.
 */

import type { Observable } from 'rxjs';
import type { Call, LayoutLayer } from '@signalwire/signalwire-js';

// Re-export SDK types for internal use
export type { Call, LayoutLayer };

/**
 * Type helper for accessing call.self with proper typing
 * The SDK's Call.self is typed as unknown for flexibility
 */
export interface CallSelf {
  id: string;
}

/**
 * Helper to safely get self ID from a Call
 */
export function getSelfId(call: Call | undefined): string | undefined {
  const self = call?.self as CallSelf | undefined;
  return self?.id;
}

/**
 * Helper to cast participants from unknown[] to Participant[]
 * The SDK uses unknown[] for flexibility, but web-components knows the shape
 */
export function castParticipants(participants: unknown[]): Participant[] {
  return participants as Participant[];
}

/**
 * Participant interface for call participants
 * Web-component specific with optional methods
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
