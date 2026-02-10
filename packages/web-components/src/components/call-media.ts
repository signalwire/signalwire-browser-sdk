/**
 * Call Media Component
 *
 * Root component that renders remote video stream and provides call context
 * to child components. Manages aspect ratio with ResizeObserver and handles
 * video stream lifecycle.
 *
 * @example
 * ```html
 * <call-media .call=${call}>
 *   <participants>
 *     <self-media mirror=${true}></self-media>
 *   </participants>
 * </call-media>
 * ```
 */

import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { provide } from '@lit/context';
import { Subscription } from 'rxjs';
import type { Call } from '../types/index.js';
import { callContext } from '../context/call-context.js';
import { debounce } from '../utils/debounce.js';
import { waitForVideoReady, attachMediaStream, detachMediaStream } from '../utils/video.js';

@customElement('sw-call-media')
export class CallMedia extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-primary: #044cf6;
      --sw-color-background: #000000;
      --sw-border-radius: 0px;

      display: block;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }

    .mcu-content {
      position: relative;
      width: 100%;
      height: 100%;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: var(--sw-color-background);
      border-radius: var(--sw-border-radius);
      overflow: hidden;
    }

    .padding-wrapper {
      position: relative;
      max-width: 100%;
      max-height: 100%;
      transition:
        width 0.3s ease,
        height 0.3s ease;
    }

    .mcu-wrapper {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      border-radius: var(--sw-border-radius);
      overflow: hidden;
    }

    .mcu-video {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: contain;
    }

    .mcu-layers {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
  `;

  /**
   * Call object with observable streams and properties
   */
  @property({ type: Object }) call?: Call;

  /**
   * Provides call context to child components
   * Note: Used by @provide decorator, TypeScript doesn't see the usage
   */
  @provide({ context: callContext })
  // @ts-expect-error - Used by @provide decorator
  private _providedCall?: Call;

  /**
   * Current remote stream value from observable
   */
  private _remoteStreamValue: MediaStream | null = null;

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = [];

  /**
   * ResizeObserver instance for aspect ratio management
   */
  private resizeObserver?: ResizeObserver;

  /**
   * Video resize event handler reference for cleanup
   */
  private videoResizeHandler?: () => void;

  /**
   * Window resize event handler reference for cleanup
   */
  private windowResizeHandler?: () => void;

  /**
   * Lifecycle: Component connected to DOM
   */
  connectedCallback() {
    super.connectedCallback();
    this._providedCall = this.call;
    this.setupSubscriptions();
  }

  /**
   * Lifecycle: React to property changes
   */
  protected updated(changedProperties: Map<string, unknown>): void {
    super.updated(changedProperties);
    if (changedProperties.has('call') && this.call) {
      // Clean up old subscriptions first
      this.cleanupSubscriptions();
      // Update context for child components
      this._providedCall = this.call;
      // Set up new subscriptions
      this.setupSubscriptions();
    }
  }

  /**
   * Lifecycle: Component disconnected from DOM
   */
  disconnectedCallback() {
    super.disconnectedCallback();
    this.cleanupSubscriptions();
    this.cleanupResizeObserver();
    this.cleanupVideoElement();
  }

  /**
   * Lifecycle: First update after render
   */
  protected firstUpdated(): void {
    const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement;
    if (video) {
      waitForVideoReady(video).then(() => {
        this.setupResizeObserver();
      });
    }
  }

  /**
   * Subscribe to call observables
   */
  private setupSubscriptions(): void {
    if (!this.call) return;

    // Subscribe to remote stream
    this.subscriptions.push(
      this.call.remoteStream$.subscribe((stream: MediaStream | null) => {
        this._remoteStreamValue = stream;
        this.requestUpdate();

        // Attach stream to video element
        const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement;
        if (video) {
          attachMediaStream(video, stream);
        }
      })
    );
  }

  /**
   * Cleanup all subscriptions
   */
  private cleanupSubscriptions(): void {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subscriptions = [];
  }

  /**
   * Setup ResizeObserver for aspect ratio management
   */
  private setupResizeObserver(): void {
    const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement;
    const paddingWrapper = this.shadowRoot?.querySelector('.padding-wrapper') as HTMLDivElement;

    if (!video || !paddingWrapper) return;

    // Store references for the update function
    this._videoElement = video;
    this._paddingWrapper = paddingWrapper;

    // Observe the host element for container size changes
    this.resizeObserver = new ResizeObserver(
      debounce(() => {
        this.recalculateDimensions();
      }, 50)
    );

    this.resizeObserver.observe(this);

    // Listen for video intrinsic dimension changes (when media orientation flips)
    this.videoResizeHandler = () => {
      this.recalculateDimensions();
    };

    video.addEventListener('resize', this.videoResizeHandler);

    // Listen for window/viewport resize changes
    // Use requestAnimationFrame to ensure layout has settled before reading dimensions
    this.windowResizeHandler = () => {
      requestAnimationFrame(() => {
        this.recalculateDimensions();
      });
    };

    window.addEventListener('resize', this.windowResizeHandler);

    // Initial calculation
    this.recalculateDimensions();
  }

  /**
   * Video element reference for dimension calculations
   */
  private _videoElement?: HTMLVideoElement;

  /**
   * Padding wrapper reference for dimension calculations
   */
  private _paddingWrapper?: HTMLDivElement;

  /**
   * Recalculate and apply dimensions based on viewport, container, and video sizes.
   * Video should never grow bigger than the visible area.
   * When container bleeds viewport, scale proportionally to maintain container's aspect ratio.
   * Uses "contain" fitting algorithm - compares aspect ratios to determine constraint.
   */
  private recalculateDimensions(): void {
    const video = this._videoElement;
    const paddingWrapper = this._paddingWrapper;

    if (!video || !paddingWrapper) return;
    if (!video.videoWidth || !video.videoHeight) return;

    // Get viewport dimensions
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Get container's bounding rect (actual rendered position and size)
    const containerRect = this.getBoundingClientRect();
    const containerWidth = containerRect.width;
    const containerHeight = containerRect.height;

    if (containerWidth <= 0 || containerHeight <= 0) return;

    // Calculate scale factors for each dimension
    // This tells us how much the container would need to shrink to fit in viewport
    const scaleX = Math.min(1, (viewportWidth - containerRect.left) / containerWidth);
    const scaleY = Math.min(1, (viewportHeight - containerRect.top) / containerHeight);

    // Use the minimum scale to maintain proportionality
    // This ensures the container's aspect ratio is preserved when scaling down
    const scale = Math.min(scaleX, scaleY);

    // Calculate available space by applying scale to container dimensions
    const maxWidth = containerWidth * scale;
    const maxHeight = containerHeight * scale;

    if (maxWidth <= 0 || maxHeight <= 0) return;

    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;

    // Calculate aspect ratios
    const videoAspectRatio = videoWidth / videoHeight;
    const availableAspectRatio = maxWidth / maxHeight;

    let finalWidth: number;
    let finalHeight: number;

    // "Contain" algorithm: compare aspect ratios to determine which dimension constrains
    if (videoAspectRatio > availableAspectRatio) {
      // Video is wider than available space - constrain by width
      finalWidth = maxWidth;
      finalHeight = finalWidth / videoAspectRatio;
    } else {
      // Video is taller than available space - constrain by height
      finalHeight = maxHeight;
      finalWidth = finalHeight * videoAspectRatio;
    }

    // Calculate offset to center video in the visible area of the container
    // When container bleeds viewport, the visible center is different from container center
    const visibleLeft = Math.max(0, containerRect.left);
    const visibleTop = Math.max(0, containerRect.top);
    const visibleRight = Math.min(viewportWidth, containerRect.right);
    const visibleBottom = Math.min(viewportHeight, containerRect.bottom);

    // Center of the visible area (in viewport coordinates)
    const visibleCenterX = (visibleLeft + visibleRight) / 2;
    const visibleCenterY = (visibleTop + visibleBottom) / 2;

    // Center of the container (in viewport coordinates)
    const containerCenterX = containerRect.left + containerWidth / 2;
    const containerCenterY = containerRect.top + containerHeight / 2;

    // Offset needed to shift from container center to visible center
    const offsetX = visibleCenterX - containerCenterX;
    const offsetY = visibleCenterY - containerCenterY;

    // Apply the calculated dimensions and offset
    paddingWrapper.style.width = `${finalWidth}px`;
    paddingWrapper.style.height = `${finalHeight}px`;
    paddingWrapper.style.paddingBottom = '0';
    paddingWrapper.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
  }

  /**
   * Cleanup ResizeObserver and event listeners
   */
  private cleanupResizeObserver(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = undefined;
    }

    const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement;
    if (video && this.videoResizeHandler) {
      video.removeEventListener('resize', this.videoResizeHandler);
      this.videoResizeHandler = undefined;
    }

    if (this.windowResizeHandler) {
      window.removeEventListener('resize', this.windowResizeHandler);
      this.windowResizeHandler = undefined;
    }
  }

  /**
   * Cleanup video element
   */
  private cleanupVideoElement(): void {
    const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement;
    if (video) {
      detachMediaStream(video);
    }
  }

  /**
   * Render the component
   */
  render() {
    return html`
      <div class="mcu-content" part="container">
        <div class="padding-wrapper">
          <div class="mcu-wrapper">
            <video
              class="mcu-video"
              part="video"
              autoplay
              playsinline
              muted
              .srcObject=${this._remoteStreamValue}
            ></video>
          </div>
          <div class="mcu-layers">
            <slot></slot>
          </div>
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
    'sw-call-media': CallMedia;
  }
}
