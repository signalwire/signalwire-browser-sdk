/**
 * Device Selector Component
 *
 * Dropdown-based selector for choosing audio/video devices. Displays device lists from
 * DeviceController observables with labeled dropdowns for microphone, camera, and speaker.
 * Includes inline preview for video (camera) and audio level (microphone) using browser API.
 *
 * @example
 * ```html
 * <sw-device-selector .deviceController=${deviceController} show-preview></sw-device-selector>
 * ```
 */

import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { Subscription } from 'rxjs';
import type { Observable } from 'rxjs';
import './audio-level.js';

/**
 * DeviceController interface for observing device lists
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
  MediaDeviceInfoToConstraints(MediaDeviceInfo: MediaDeviceInfo | null): MediaTrackConstraints;
  selectAudioInputDevice(device: MediaDeviceInfo | null): void;
  selectVideoInputDevice(device: MediaDeviceInfo | null): void;
  selectAudioOutputDevice(device: MediaDeviceInfo | null): void;
  enableDeviceMonitoring(): void;
  disableDeviceMonitoring(): void;

  getLocalStream?: () => Promise<MediaStream>;
}

type DeviceType = 'microphone' | 'camera' | 'speaker';

@customElement('sw-device-selector')
export class DeviceSelector extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-primary: #044cf6;
      --sw-color-primary-hover: #0339c4;
      --sw-color-background: #1a1a1a;
      --sw-color-surface: #2a2a2a;
      --sw-color-surface-hover: #3a3a3a;
      --sw-color-text: #ffffff;
      --sw-color-text-muted: #a0a0a0;
      --sw-color-border: #404040;
      --sw-color-success: #10b981;
      --sw-border-radius: 8px;
      --sw-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --sw-space-1: 4px;
      --sw-space-2: 8px;
      --sw-space-3: 12px;
      --sw-space-4: 16px;
      --sw-space-6: 24px;

      display: block;
      font-family: var(--sw-font-family);
      color: var(--sw-color-text);
    }

    .container {
      background: var(--sw-color-background);
      border-radius: var(--sw-border-radius);
      border: 1px solid var(--sw-color-border);
      overflow: hidden;
      min-width: 300px;
      padding: var(--sw-space-4);
    }

    .device-section {
      margin-bottom: var(--sw-space-4);
    }

    .device-section:last-of-type {
      margin-bottom: 0;
    }

    .device-label {
      display: flex;
      align-items: center;
      gap: var(--sw-space-2);
      font-size: 14px;
      font-weight: 500;
      color: var(--sw-color-text);
      margin-bottom: var(--sw-space-2);
    }

    .device-icon {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      color: var(--sw-color-text-muted);
    }

    .device-select-wrapper {
      position: relative;
    }

    .device-select {
      width: 100%;
      padding: var(--sw-space-3) var(--sw-space-4);
      padding-right: 36px;
      background: var(--sw-color-surface);
      border: 1px solid var(--sw-color-border);
      border-radius: calc(var(--sw-border-radius) - 4px);
      color: var(--sw-color-text);
      font-size: 14px;
      font-family: var(--sw-font-family);
      cursor: pointer;
      appearance: none;
      -webkit-appearance: none;
      -moz-appearance: none;
      transition:
        border-color 0.2s ease,
        background-color 0.2s ease;
    }

    .device-select:hover {
      background: var(--sw-color-surface-hover);
    }

    .device-select:focus {
      outline: none;
      border-color: var(--sw-color-primary);
      box-shadow: 0 0 0 2px rgba(4, 76, 246, 0.2);
    }

    .device-select:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .device-select option {
      background: var(--sw-color-surface);
      color: var(--sw-color-text);
      padding: var(--sw-space-2);
    }

    .select-arrow {
      position: absolute;
      right: var(--sw-space-3);
      top: 50%;
      transform: translateY(-50%);
      width: 16px;
      height: 16px;
      color: var(--sw-color-text-muted);
      pointer-events: none;
    }

    .no-devices {
      padding: var(--sw-space-3) var(--sw-space-4);
      background: var(--sw-color-surface);
      border: 1px solid var(--sw-color-border);
      border-radius: calc(var(--sw-border-radius) - 4px);
      color: var(--sw-color-text-muted);
      font-size: 14px;
    }

    .device-preview {
      margin-top: var(--sw-space-3);
    }

    .video-preview {
      width: 100%;
      aspect-ratio: 16/9;
      background: #000;
      border-radius: calc(var(--sw-border-radius) - 4px);
      overflow: hidden;
    }

    .video-preview video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transform: scaleX(-1);
    }

    .video-preview-placeholder {
      width: 100%;
      aspect-ratio: 16/9;
      background: var(--sw-color-surface);
      border-radius: calc(var(--sw-border-radius) - 4px);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--sw-color-text-muted);
      font-size: 14px;
    }

    .audio-preview {
      display: flex;
      align-items: center;
      gap: var(--sw-space-3);
      padding: var(--sw-space-3);
      background: var(--sw-color-surface);
      border-radius: calc(var(--sw-border-radius) - 4px);
    }

    .audio-preview-label {
      font-size: 12px;
      color: var(--sw-color-text-muted);
      flex-shrink: 0;
    }

    .audio-level-wrapper {
      flex: 1;
      display: flex;
      justify-content: center;
    }

    .test-speaker-btn {
      padding: var(--sw-space-2) var(--sw-space-4);
      background: var(--sw-color-primary);
      color: white;
      border: none;
      border-radius: calc(var(--sw-border-radius) - 4px);
      font-size: 14px;
      cursor: pointer;
      transition: background-color 0.2s ease;
    }

    .test-speaker-btn:hover {
      background: var(--sw-color-primary-hover);
    }

    .test-speaker-btn:focus {
      outline: none;
      box-shadow:
        0 0 0 2px var(--sw-color-background),
        0 0 0 4px var(--sw-color-primary);
    }

    .test-speaker-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Scrollbar styling for select on some browsers */
    .device-select::-webkit-scrollbar {
      width: 8px;
    }

    .device-select::-webkit-scrollbar-track {
      background: var(--sw-color-background);
    }

    .device-select::-webkit-scrollbar-thumb {
      background: var(--sw-color-border);
      border-radius: 4px;
    }

    .device-select::-webkit-scrollbar-thumb:hover {
      background: var(--sw-color-text-muted);
    }
  `;

  /**
   * Device controller with observables for device lists
   */
  @property({ type: Object }) deviceController?: DeviceController;

  /**
   * Whether to show the preview panel
   */
  @property({ type: Boolean, attribute: 'show-preview' }) showPreview = false;

  /**
   * Audio input devices
   */
  @state() private _audioInputDevices: MediaDeviceInfo[] = [];

  /**
   * Video input devices
   */
  @state() private _videoInputDevices: MediaDeviceInfo[] = [];

  /**
   * Audio output devices
   */
  @state() private _audioOutputDevices: MediaDeviceInfo[] = [];

  /**
   * Selected audio input device
   */
  @state() private _selectedAudioInput: MediaDeviceInfo | null = null;

  /**
   * Selected video input device
   */
  @state() private _selectedVideoInput: MediaDeviceInfo | null = null;

  /**
   * Selected audio output device
   */
  @state() private _selectedAudioOutput: MediaDeviceInfo | null = null;

  /**
   * Video preview stream from camera
   */
  @state() private _videoPreviewStream: MediaStream | null = null;

  /**
   * Audio preview stream from microphone
   */
  @state() private _audioPreviewStream: MediaStream | null = null;

  /**
   * Is test audio playing
   */
  @state() private _isTestingAudio = false;

  /**
   * Whether the component is currently visible (combines all visibility factors)
   */
  private _isComponentVisible = false;

  /**
   * Whether the component is in the viewport (IntersectionObserver)
   */
  private _isInViewport = false;

  /**
   * Whether the document/tab is visible
   */
  private _isDocumentVisible = true;

  /**
   * Whether the component is CSS-visible (display, visibility, opacity)
   */
  private _isCSSVisible = true;

  /**
   * Video element reference
   */
  private _videoElement?: HTMLVideoElement;

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = [];

  /**
   * Audio element for speaker test
   */
  private _testAudioElement?: HTMLAudioElement;

  /**
   * IntersectionObserver for viewport visibility
   */
  private _intersectionObserver?: IntersectionObserver;

  /**
   * Bound handler for document visibility change
   */
  private _boundHandleDocumentVisibility = this.handleDocumentVisibilityChange.bind(this);

  /**
   * Interval ID for CSS visibility polling
   */
  private _cssVisibilityCheckInterval?: ReturnType<typeof setInterval>;

  /**
   * Flag to prevent concurrent preview initialization
   */
  private _isInitializingPreviews = false;

  /**
   * Interval in milliseconds for checking CSS visibility changes
   */
  private static readonly CSS_VISIBILITY_CHECK_INTERVAL_MS = 200;

  /**
   * Lifecycle: Component connected to DOM
   */
  connectedCallback() {
    super.connectedCallback();
    this.setupSubscriptions();
    this.setupVisibilityObservers();
  }

  /**
   * Lifecycle: React to property changes
   */
  protected updated(changedProperties: Map<string, unknown>): void {
    super.updated(changedProperties);
    if (changedProperties.has('deviceController')) {
      this.cleanupSubscriptions();
      this.setupSubscriptions();
    }
    if (changedProperties.has('showPreview')) {
      if (this.showPreview && this._isComponentVisible) {
        // Only initialize if component is visible
        this.initializePreviews();
      } else if (!this.showPreview) {
        // Always cleanup when showPreview is disabled
        this.cleanupVideoPreviewStream();
        this.cleanupAudioPreviewStream();
      }
    }
  }

  /**
   * Lifecycle: Component disconnected from DOM
   */
  disconnectedCallback() {
    super.disconnectedCallback();
    this.cleanupSubscriptions();
    this.cleanupVisibilityObservers();
    this.cleanupVideoPreviewStream();
    this.cleanupAudioPreviewStream();
    this.stopTestAudio();
  }

  /**
   * Setup all visibility observers (IntersectionObserver, document visibility, CSS polling)
   */
  private setupVisibilityObservers(): void {
    // Defensive cleanup in case of multiple calls without disconnect
    this.cleanupVisibilityObservers();

    // Setup IntersectionObserver for viewport visibility
    this._intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          this._isInViewport = entry.isIntersecting;
          this.updateVisibilityState();
        }
      },
      { threshold: 0 }
    );
    this._intersectionObserver.observe(this);

    // Setup document visibility change listener
    this._isDocumentVisible = document.visibilityState === 'visible';
    document.addEventListener('visibilitychange', this._boundHandleDocumentVisibility);

    // Setup CSS visibility polling (checks opacity, display, visibility)
    this._isCSSVisible = this.checkCSSVisibility();
    this._cssVisibilityCheckInterval = setInterval(() => {
      const wasVisible = this._isCSSVisible;
      this._isCSSVisible = this.checkCSSVisibility();
      if (wasVisible !== this._isCSSVisible) {
        this.updateVisibilityState();
      }
    }, DeviceSelector.CSS_VISIBILITY_CHECK_INTERVAL_MS);
  }

  /**
   * Cleanup all visibility observers
   */
  private cleanupVisibilityObservers(): void {
    if (this._intersectionObserver) {
      this._intersectionObserver.disconnect();
      this._intersectionObserver = undefined;
    }

    document.removeEventListener('visibilitychange', this._boundHandleDocumentVisibility);

    if (this._cssVisibilityCheckInterval) {
      clearInterval(this._cssVisibilityCheckInterval);
      this._cssVisibilityCheckInterval = undefined;
    }
  }

  /**
   * Handle document visibility change (tab switching)
   */
  private handleDocumentVisibilityChange(): void {
    this._isDocumentVisible = document.visibilityState === 'visible';
    this.updateVisibilityState();
  }

  /**
   * Check if the component is visible via CSS (display, visibility, opacity)
   * Traverses the DOM tree including shadow DOM boundaries
   */
  private checkCSSVisibility(): boolean {
    // Guard against being called when disconnected
    if (!this.isConnected) {
      return false;
    }

    let element: HTMLElement | null = this;
    while (element) {
      const style = getComputedStyle(element);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseFloat(style.opacity) === 0
      ) {
        return false;
      }

      // Handle shadow DOM boundaries by traversing through shadow hosts
      if (element.parentElement) {
        element = element.parentElement;
      } else {
        const root = element.getRootNode();
        element = root instanceof ShadowRoot ? (root.host as HTMLElement) : null;
      }
    }
    return true;
  }

  /**
   * Update the combined visibility state and manage preview streams accordingly
   */
  private updateVisibilityState(): void {
    const wasVisible = this._isComponentVisible;
    this._isComponentVisible = this._isInViewport && this._isDocumentVisible && this._isCSSVisible;

    // Only react if visibility actually changed
    if (wasVisible === this._isComponentVisible) {
      return;
    }

    if (this._isComponentVisible && this.showPreview) {
      // Component became visible - start previews
      this.initializePreviews();
    } else if (!this._isComponentVisible) {
      // Component became invisible - stop previews
      this.cleanupVideoPreviewStream();
      this.cleanupAudioPreviewStream();
    }
  }

  /**
   * Subscribe to device controller observables
   */
  private setupSubscriptions(): void {
    if (!this.deviceController) return;

    // Subscribe to audio input devices
    this.subscriptions.push(
      this.deviceController.audioInputDevices$.subscribe((devices) => {
        this._audioInputDevices = devices;
      })
    );

    // Subscribe to video input devices
    this.subscriptions.push(
      this.deviceController.videoInputDevices$.subscribe((devices) => {
        this._videoInputDevices = devices;
      })
    );

    // Subscribe to audio output devices
    this.subscriptions.push(
      this.deviceController.audioOutputDevices$.subscribe((devices) => {
        this._audioOutputDevices = devices;
      })
    );

    // Subscribe to selected devices if available
    if (this.deviceController.selectedAudioInputDevice$) {
      this.subscriptions.push(
        this.deviceController.selectedAudioInputDevice$.subscribe((device) => {
          this._selectedAudioInput = device;
        })
      );
    }

    if (this.deviceController.selectedVideoInputDevice$) {
      this.subscriptions.push(
        this.deviceController.selectedVideoInputDevice$.subscribe((device) => {
          this._selectedVideoInput = device;
        })
      );
    }

    if (this.deviceController.selectedAudioOutputDevice$) {
      this.subscriptions.push(
        this.deviceController.selectedAudioOutputDevice$.subscribe((device) => {
          this._selectedAudioOutput = device;
        })
      );
    }
  }

  /**
   * Cleanup all subscriptions
   */
  private cleanupSubscriptions(): void {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subscriptions = [];
  }

  /**
   * Cleanup video preview stream
   * Best practice from SDK: Pause video, clear srcObject, remove tracks from stream, then stop tracks
   * @see https://webrtchacks.com/srcobject-intervention/
   */
  private cleanupVideoPreviewStream(): void {
    // Step 1: Pause and clear the video element
    if (this._videoElement) {
      this._videoElement.pause();
      this._videoElement.srcObject = null;
      this._videoElement = undefined;
    }

    // Also check for any video element in shadow DOM (in case _videoElement wasn't set)
    const videoElement = this.shadowRoot?.querySelector('video');
    if (videoElement) {
      videoElement.pause();
      videoElement.srcObject = null;
    }

    // Step 2: Remove tracks from stream before stopping (SDK pattern)
    if (this._videoPreviewStream) {
      const tracks = this._videoPreviewStream.getTracks();
      tracks.forEach((track: MediaStreamTrack) => {
        // Remove track from stream first (important for proper release)
        this._videoPreviewStream?.removeTrack(track);
        track.stop();
      });
      this._videoPreviewStream = null;
    }
  }

  /**
   * Cleanup audio preview stream
   * Best practice from SDK: Release audio components, remove tracks from stream, then stop tracks
   * @see https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop
   */
  private cleanupAudioPreviewStream(): void {
    // Step 1: Release resources from all audio-level components synchronously
    // This closes their AudioContext and disconnects MediaStreamAudioSourceNode
    const audioLevelComponents = this.shadowRoot?.querySelectorAll('sw-audio-level');
    audioLevelComponents?.forEach((component) => {
      const audioLevel = component as HTMLElement & {
        releaseResources?: () => void;
        stream?: MediaStream;
      };
      if (audioLevel.releaseResources) {
        audioLevel.releaseResources();
      } else {
        // Fallback for older versions
        audioLevel.stream = undefined;
      }
    });

    // Step 2: Remove tracks from stream before stopping (SDK pattern)
    if (this._audioPreviewStream) {
      const tracks = this._audioPreviewStream.getTracks();
      tracks.forEach((track: MediaStreamTrack) => {
        // Remove track from stream first (important for proper release)
        this._audioPreviewStream?.removeTrack(track);
        track.stop();
      });
      this._audioPreviewStream = null;
    }
  }

  /**
   * Get video preview stream from browser API
   */
  private async getVideoPreviewStream(deviceId?: string): Promise<void> {
    this.cleanupVideoPreviewStream();

    if (!this.showPreview) return;

    try {
      const constraints: MediaStreamConstraints = {
        video: deviceId ? { deviceId: { exact: deviceId } } : true,
        audio: false
      };
      this._videoPreviewStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.updateVideoElement();
    } catch (error) {
      console.warn('Failed to get video preview stream:', error);
      this._videoPreviewStream = null;
    }
  }

  /**
   * Get audio preview stream from browser API
   */
  private async getAudioPreviewStream(deviceId?: string): Promise<void> {
    this.cleanupAudioPreviewStream();

    if (!this.showPreview) return;

    try {
      const constraints: MediaStreamConstraints = {
        video: false,
        audio: deviceId ? { deviceId: { exact: deviceId } } : true
      };
      this._audioPreviewStream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (error) {
      console.warn('Failed to get audio preview stream:', error);
      this._audioPreviewStream = null;
    }
  }

  /**
   * Update video element with current stream
   */
  private updateVideoElement(): void {
    if (this._videoElement && this._videoPreviewStream) {
      this._videoElement.srcObject = this._videoPreviewStream;
    }
  }

  /**
   * Initialize previews when show-preview is enabled
   */
  private async initializePreviews(): Promise<void> {
    // Prevent concurrent initialization to avoid stream leaks on rapid visibility toggles
    if (!this.showPreview || this._isInitializingPreviews) return;

    this._isInitializingPreviews = true;
    try {
      // Get video preview if we have video devices
      if (this._videoInputDevices.length > 0) {
        const deviceId = this._selectedVideoInput?.deviceId;
        await this.getVideoPreviewStream(deviceId);
      }

      // Get audio preview if we have audio devices
      if (this._audioInputDevices.length > 0) {
        const deviceId = this._selectedAudioInput?.deviceId;
        await this.getAudioPreviewStream(deviceId);
      }
    } finally {
      this._isInitializingPreviews = false;
    }
  }

  /**
   * Handle device selection change from dropdown
   */
  private handleDeviceChange(event: Event, deviceType: DeviceType): void {
    if (!this.deviceController) return;

    const select = event.target as HTMLSelectElement;
    const deviceId = select.value;

    let device: MediaDeviceInfo | null = null;

    switch (deviceType) {
      case 'microphone':
        device = this._audioInputDevices.find((d) => d.deviceId === deviceId) || null;
        this._selectedAudioInput = device;
        this.deviceController.selectAudioInputDevice?.(device);
        // Update audio preview stream with new device
        if (this.showPreview) {
          this.getAudioPreviewStream(deviceId);
        }
        break;
      case 'camera':
        device = this._videoInputDevices.find((d) => d.deviceId === deviceId) || null;
        this._selectedVideoInput = device;
        this.deviceController.selectVideoInputDevice?.(device);
        // Update video preview stream with new device
        if (this.showPreview) {
          this.getVideoPreviewStream(deviceId);
        }
        break;
      case 'speaker':
        device = this._audioOutputDevices.find((d) => d.deviceId === deviceId) || null;
        this._selectedAudioOutput = device;
        this.deviceController.selectAudioOutputDevice?.(device);
        break;
    }

    if (device) {
      this.dispatchEvent(
        new CustomEvent('sw-device-change', {
          detail: { device, deviceType },
          bubbles: true,
          composed: true
        })
      );
    }
  }

  /**
   * Test speaker by playing a test tone
   */
  private async testSpeaker(): Promise<void> {
    if (this._isTestingAudio) {
      this.stopTestAudio();
      return;
    }

    try {
      this._isTestingAudio = true;

      // Create oscillator-based test tone
      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = 440; // A4 note
      gainNode.gain.value = 0.3;

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start();

      // Stop after 1 second
      setTimeout(() => {
        oscillator.stop();
        audioContext.close();
        this._isTestingAudio = false;
      }, 1000);

      this.dispatchEvent(
        new CustomEvent('sw-test-speaker', {
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to play test audio:', error);
      this._isTestingAudio = false;
    }
  }

  /**
   * Stop test audio
   */
  private stopTestAudio(): void {
    if (this._testAudioElement) {
      this._testAudioElement.pause();
      this._testAudioElement = undefined;
    }
    this._isTestingAudio = false;
  }

  /**
   * Render device icon
   */
  private renderDeviceIcon(deviceType: DeviceType) {
    switch (deviceType) {
      case 'microphone':
        return html`<svg class="device-icon" viewBox="0 0 24 24" fill="currentColor">
          <path
            d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z"
          />
        </svg>`;
      case 'camera':
        return html`<svg class="device-icon" viewBox="0 0 24 24" fill="currentColor">
          <path
            d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"
          />
        </svg>`;
      case 'speaker':
        return html`<svg class="device-icon" viewBox="0 0 24 24" fill="currentColor">
          <path
            d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
          />
        </svg>`;
    }
  }

  /**
   * Render dropdown arrow icon
   */
  private renderSelectArrow() {
    return html`<svg class="select-arrow" viewBox="0 0 24 24" fill="currentColor">
      <path d="M7 10l5 5 5-5z" />
    </svg>`;
  }

  /**
   * Render a device selection section
   */
  private renderDeviceSection(
    deviceType: DeviceType,
    label: string,
    devices: MediaDeviceInfo[],
    selectedDevice: MediaDeviceInfo | null
  ) {
    return html`
      <div class="device-section" part="device-section">
        <label class="device-label" for="select-${deviceType}">
          ${this.renderDeviceIcon(deviceType)}
          <span>${label}</span>
        </label>
        ${devices.length === 0
          ? html`<div class="no-devices">No ${label.toLowerCase()} found</div>`
          : html`
              <div class="device-select-wrapper">
                <select
                  id="select-${deviceType}"
                  class="device-select"
                  part="device-select"
                  aria-label="${label}"
                  .value=${selectedDevice?.deviceId || ''}
                  @change=${(e: Event) => this.handleDeviceChange(e, deviceType)}
                >
                  ${devices.map(
                    (device) => html`
                      <option
                        value="${device.deviceId}"
                        ?selected=${selectedDevice?.deviceId === device.deviceId}
                      >
                        ${device.label || `Device ${device.deviceId.slice(0, 8)}`}
                      </option>
                    `
                  )}
                </select>
                ${this.renderSelectArrow()}
              </div>
            `}
      </div>
    `;
  }

  /**
   * Render video preview for camera section
   */
  private renderVideoPreview() {
    if (!this.showPreview || this._videoInputDevices.length === 0) {
      return nothing;
    }

    return html`
      <div class="device-preview">
        ${this._videoPreviewStream
          ? html`
              <div class="video-preview">
                <video
                  autoplay
                  playsinline
                  muted
                  .srcObject=${this._videoPreviewStream}
                  @loadedmetadata=${(e: Event) => {
                    const video = e.target as HTMLVideoElement;
                    this._videoElement = video;
                    video.play().catch(() => {});
                  }}
                ></video>
              </div>
            `
          : html` <div class="video-preview-placeholder">Click to enable camera preview</div> `}
      </div>
    `;
  }

  /**
   * Render audio level preview for microphone section
   */
  private renderAudioPreview() {
    if (!this.showPreview || this._audioInputDevices.length === 0) {
      return nothing;
    }

    return html`
      <div class="device-preview">
        <div class="audio-preview">
          <span class="audio-preview-label">Level:</span>
          <div class="audio-level-wrapper">
            ${this._audioPreviewStream
              ? html`
                  <sw-audio-level
                    .stream=${this._audioPreviewStream}
                    bars="10"
                    orientation="horizontal"
                    maxSize="20"
                  ></sw-audio-level>
                `
              : html`
                  <span style="color: var(--sw-color-text-muted); font-size: 12px;"
                    >No audio input</span
                  >
                `}
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render the component
   */
  render() {
    return html`
      <div class="container" part="container">
        ${this.renderDeviceSection(
          'microphone',
          'Microphone',
          this._audioInputDevices,
          this._selectedAudioInput
        )}
        ${this.renderAudioPreview()}
        ${this.renderDeviceSection(
          'camera',
          'Camera',
          this._videoInputDevices,
          this._selectedVideoInput
        )}
        ${this.renderVideoPreview()}
        ${this.renderDeviceSection(
          'speaker',
          'Speaker',
          this._audioOutputDevices,
          this._selectedAudioOutput
        )}

        <div class="device-section">
          <button
            class="test-speaker-btn"
            @click=${this.testSpeaker}
            ?disabled=${this._isTestingAudio}
            aria-label="Test speaker"
          >
            ${this._isTestingAudio ? 'Playing...' : 'Test Speaker'}
          </button>
        </div>
      </div>
    `;
  }
}

/**
 * Declare global type for TypeScript
 */
declare global {
  interface HTMLElementTagNameMap {
    'sw-device-selector': DeviceSelector;
  }
}
