import type { Observable } from 'rxjs';

/**
 * Device interface for media device management
 * Provides access to media devices and device selection
 */
export interface DeviceController {
  // Observable getters for device lists
  readonly audioInputDevices$: Observable<MediaDeviceInfo[]>;
  readonly audioOutputDevices$: Observable<MediaDeviceInfo[]>;
  readonly videoInputDevices$: Observable<MediaDeviceInfo[]>;

  // Observable getters for selected devices
  readonly selectedAudioInputDevice$: Observable<MediaDeviceInfo | null>;
  readonly selectedAudioOutputDevice$: Observable<MediaDeviceInfo | null>;
  readonly selectedVideoInputDevice$: Observable<MediaDeviceInfo | null>;

  // Current value getters
  readonly selectedAudioInputDevice: MediaDeviceInfo | null;
  readonly selectedAudioOutputDevice: MediaDeviceInfo | null;
  readonly selectedVideoInputDevice: MediaDeviceInfo | null;

  readonly audioInputDevices: MediaDeviceInfo[];
  readonly audioOutputDevices: MediaDeviceInfo[];
  readonly videoInputDevices: MediaDeviceInfo[];

  // Device constraints
  readonly selectedAudioInputDeviceConstraints: MediaTrackConstraints;
  readonly selectedVideoInputDeviceConstraints: MediaTrackConstraints;

  // Methods
  deviceInfoToConstraints(deviceInfo: MediaDeviceInfo | null): MediaTrackConstraints;
  setSelectedAudioInputDevice(device: MediaDeviceInfo | null): void;
  setSelectedVideoInputDevice(device: MediaDeviceInfo | null): void;
  setSelectedAudioOutputDevice(device: MediaDeviceInfo | null): void;
  enableDeviceMonitoring(): void;
  disableDeviceMonitoring(): void;

  // Error stream
  readonly errors$: Observable<Error>;
}
