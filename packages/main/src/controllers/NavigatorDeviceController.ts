import { debounceTime, distinctUntilChanged, interval, map, takeUntil, tap } from 'rxjs';

import { Destroyable } from '../behaviors/Destroyable';
import { PreferencesContainer } from '../containers/PreferencesContainer';
import { getLogger } from '../utils/logger';

import type { DeviceController } from '../interfaces/DeviceController';
import type { Observable, Subscription } from 'rxjs';

const logger = getLogger();

interface DevicesState {
  audioinput: MediaDeviceInfo[];
  audiooutput: MediaDeviceInfo[];
  videoinput: MediaDeviceInfo[];
}

interface SelectedDevicesState {
  audioinput: MediaDeviceInfo | null;
  audiooutput: MediaDeviceInfo | null;
  videoinput: MediaDeviceInfo | null;
}

const initialDevicesState: DevicesState = {
  audioinput: [],
  audiooutput: [],
  videoinput: []
};

const initialSelectedDevicesState: SelectedDevicesState = {
  audioinput: null,
  audiooutput: null,
  videoinput: null
};

const selectDevice = (
  devices: MediaDeviceInfo[] = [],
  selected: MediaDeviceInfo | null,
  preferred: MediaDeviceInfo | null
): MediaDeviceInfo | null => {
  const available = selected
    ? Boolean(
        devices.find(
          // if the selected device was a default device(changed), a new default device will be selected automatically
          (device) => device.deviceId === selected.deviceId || device.label === selected.label
        )
      )
    : true;

  if ((!selected || !available) && devices.length > 0) {
    const preferredDevice = preferred
      ? devices.find(
          (device) => device.deviceId === preferred.deviceId || device.label === preferred.label
        )
      : undefined;
    return preferredDevice ?? devices[0];
  }

  return selected;
};

export class NavigatorDeviceController extends Destroyable implements DeviceController {
  private deviceChangeHandler = () => {
    logger.debug('[DeviceController] Device change detected');
    void this.enumerateDevices();
  };

  private _devicesPoolingSubscription?: Subscription;
  private _devicesState$ = this.createBehaviorSubject<DevicesState>(initialDevicesState);
  private _selectedDevicesState$ = this.createBehaviorSubject<SelectedDevicesState>(
    initialSelectedDevicesState
  );

  // Error stream
  private _errors$ = this.createSubject<Error>();
  constructor() {
    super();
    this.init();
  }
  public get selectedAudioInputDeviceConstraints(): MediaTrackConstraints {
    return this.deviceInfoToConstraints(this.selectedAudioInputDevice);
  }

  public get selectedVideoInputDeviceConstraints(): MediaTrackConstraints {
    return this.deviceInfoToConstraints(this.selectedVideoInputDevice);
  }

  public deviceInfoToConstraints(deviceInfo: MediaDeviceInfo | null): MediaTrackConstraints {
    if (!deviceInfo?.deviceId || deviceInfo.deviceId.trim() === '') {
      return {};
    }
    const devices =
      deviceInfo.kind === 'audioinput' ? this.audioInputDevices : this.videoInputDevices;
    const device =
      devices.find((device) => device.deviceId === deviceInfo.deviceId) ??
      devices.find((device) => device.label === deviceInfo.label);
    if (device) {
      return { deviceId: { exact: device.deviceId } };
    }
    return {};
  }

  public get errors$(): Observable<Error> {
    return this._errors$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  // Observable getters for device lists by kind
  public get audioInputDevices$(): Observable<MediaDeviceInfo[]> {
    return this._devicesState$.pipe(
      map((state) => state.audioinput),
      distinctUntilChanged(),
      takeUntil(this.destroyed$)
    );
  }

  public get audioOutputDevices$(): Observable<MediaDeviceInfo[]> {
    return this._devicesState$.pipe(
      map((state) => state.audiooutput),
      distinctUntilChanged(),
      takeUntil(this.destroyed$)
    );
  }

  public get videoInputDevices$(): Observable<MediaDeviceInfo[]> {
    return this._devicesState$.pipe(
      map((state) => state.videoinput),
      distinctUntilChanged(),
      takeUntil(this.destroyed$)
    );
  }

  public get selectedAudioInputDevice$(): Observable<MediaDeviceInfo | null> {
    return this._selectedDevicesState$.asObservable().pipe(
      map((state) => state.audioinput),
      distinctUntilChanged(),
      takeUntil(this.destroyed$),
      tap((info) => logger.debug('[DeviceController] Selected audio input device changed:', info))
    );
  }

  public get selectedAudioOutputDevice$(): Observable<MediaDeviceInfo | null> {
    return this._selectedDevicesState$.asObservable().pipe(
      map((state) => state.audiooutput),
      distinctUntilChanged(),
      takeUntil(this.destroyed$),
      tap((info) => logger.debug('[DeviceController] Selected audio output device changed:', info))
    );
  }

  public get selectedVideoInputDevice$(): Observable<MediaDeviceInfo | null> {
    return this._selectedDevicesState$.asObservable().pipe(
      map((state) => state.videoinput),
      distinctUntilChanged(),
      takeUntil(this.destroyed$),
      tap((info) => logger.debug('[DeviceController] Selected video input device changed:', info))
    );
  }

  // Current value getters for selected devices
  public get selectedAudioInputDevice(): MediaDeviceInfo | null {
    return this._selectedDevicesState$.value.audioinput;
  }

  public get selectedAudioOutputDevice(): MediaDeviceInfo | null {
    return this._selectedDevicesState$.value.audiooutput;
  }

  public get selectedVideoInputDevice(): MediaDeviceInfo | null {
    return this._selectedDevicesState$.value.videoinput;
  }

  public get audioInputDevices(): MediaDeviceInfo[] {
    return this._devicesState$.value.audioinput;
  }

  public get audioOutputDevices(): MediaDeviceInfo[] {
    return this._devicesState$.value.audiooutput;
  }

  public get videoInputDevices(): MediaDeviceInfo[] {
    return this._devicesState$.value.videoinput;
  }

  // Setters for selected devices
  public selectAudioInputDevice(device: MediaDeviceInfo | null): void {
    this._selectedDevicesState$.next({
      ...this._selectedDevicesState$.value,
      audioinput: device
    });
  }

  public selectVideoInputDevice(device: MediaDeviceInfo | null): void {
    logger.debug('[DeviceController] Setting selected video input device:', device);
    this._selectedDevicesState$.next({
      ...this._selectedDevicesState$.value,
      videoinput: device
    });
  }

  public selectAudioOutputDevice(device: MediaDeviceInfo | null): void {
    this._selectedDevicesState$.next({
      ...this._selectedDevicesState$.value,
      audiooutput: device
    });
  }

  private init(): void {
    // Listen for device changes
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (navigator.mediaDevices) {
      // Subscribe to device state changes and auto-select devices
      this.subscribeTo(
        this._devicesState$.pipe(debounceTime(PreferencesContainer.instance.deviceDebounceTime)),
        (devicesState) => {
          const currentSelected = this._selectedDevicesState$.value;

          const newAudioInput = selectDevice(
            devicesState.audioinput,
            currentSelected.audioinput,
            PreferencesContainer.instance.preferredAudioInput
          );

          const newAudioOutput = selectDevice(
            devicesState.audiooutput,
            currentSelected.audiooutput,
            PreferencesContainer.instance.preferredAudioOutput
          );

          const newVideoInput = selectDevice(
            devicesState.videoinput,
            currentSelected.videoinput,
            PreferencesContainer.instance.preferredVideoInput
          );

          // Only update if something changed
          if (
            newAudioInput !== currentSelected.audioinput ||
            newAudioOutput !== currentSelected.audiooutput ||
            newVideoInput !== currentSelected.videoinput
          ) {
            this._selectedDevicesState$.next({
              audioinput: newAudioInput,
              audiooutput: newAudioOutput,
              videoinput: newVideoInput
            });
          }
        }
      );
      void this.enumerateDevices();
    }
  }

  public enableDeviceMonitoring(): void {
    this.disableDeviceMonitoring();
    navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeHandler);

    if (PreferencesContainer.instance.devicePollingInterval > 0) {
      this._devicesPoolingSubscription = interval(
        PreferencesContainer.instance.devicePollingInterval
      ).subscribe(() => {
        logger.debug('[DeviceController] Polling devices due to interval');
        void this.enumerateDevices();
      });
    }

    void this.enumerateDevices();
  }

  public disableDeviceMonitoring(): void {
    navigator.mediaDevices.removeEventListener('devicechange', this.deviceChangeHandler);
    if (this._devicesPoolingSubscription) {
      this._devicesPoolingSubscription.unsubscribe();
      this._devicesPoolingSubscription = undefined;
    }
  }

  private async enumerateDevices(): Promise<void> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();

      const devicesByKind: DevicesState = devices.reduce(
        (acc, device) => {
          const kind = device.kind as keyof DevicesState;
          acc[kind].push(device);
          return acc;
        },
        {
          audioinput: [],
          audiooutput: [],
          videoinput: []
        } as DevicesState
      );

      // Update state in a single emission
      this._devicesState$.next(devicesByKind);

      logger.debug('[DeviceController] Devices enumerated:', {
        audioInputs: devicesByKind.audioinput.length,
        audioOutputs: devicesByKind.audiooutput.length,
        videoInputs: devicesByKind.videoinput.length
      });
    } catch (error) {
      logger.error('[DeviceController] Failed to enumerate devices:', error);
      this._errors$.next(error as Error);
    }
  }

  public destroy(): void {
    this.disableDeviceMonitoring();
    super.destroy();
  }
}
