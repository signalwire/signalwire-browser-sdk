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

import { LitElement, html, css } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { provide } from '@lit/context'
import { Subscription } from 'rxjs'
import type { Call } from '../types/index.js'
import { callContext } from '../context/call-context.js'
import { debounce } from '../utils/debounce.js'
import { waitForVideoReady, attachMediaStream, detachMediaStream } from '../utils/video.js'

@customElement('call-media')
export class CallMedia extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .mcu-content {
      position: relative;
      width: 100%;
      height: 100%;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .padding-wrapper {
      padding-bottom: 56.25%; /* Default 16:9 */
      position: relative;
      width: 100%;
      transition: padding-bottom 0.3s ease;
    }

    .mcu-wrapper {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
    }

    .mcu-video {
      width: 100%;
      max-height: 100%;
      display: block;
    }

    .mcu-layers {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
  `

  /**
   * Call object with observable streams and properties
   */
  @property({ type: Object }) call?: Call

  /**
   * Provides call context to child components
   * Note: Used by @provide decorator, TypeScript doesn't see the usage
   */
  @provide({ context: callContext })
  // @ts-expect-error - Used by @provide decorator
  private _providedCall?: Call

  /**
   * Current remote stream value from observable
   */
  private _remoteStreamValue: MediaStream | null = null

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = []

  /**
   * ResizeObserver instance for aspect ratio management
   */
  private resizeObserver?: ResizeObserver

  /**
   * Video resize event handler reference for cleanup
   */
  private videoResizeHandler?: () => void

  /**
   * Lifecycle: Component connected to DOM
   */
  connectedCallback() {
    super.connectedCallback()
    this._providedCall = this.call
    this.setupSubscriptions()
  }

  /**
   * Lifecycle: Component disconnected from DOM
   */
  disconnectedCallback() {
    super.disconnectedCallback()
    this.cleanupSubscriptions()
    this.cleanupResizeObserver()
    this.cleanupVideoElement()
  }

  /**
   * Lifecycle: First update after render
   */
  protected firstUpdated(): void {
    const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement
    if (video) {
      waitForVideoReady(video).then(() => {
        this.setupResizeObserver()
      })
    }
  }

  /**
   * Subscribe to call observables
   */
  private setupSubscriptions(): void {
    if (!this.call) return

    // Subscribe to remote stream
    this.subscriptions.push(
      this.call.remoteStream$.subscribe((stream) => {
        this._remoteStreamValue = stream
        this.requestUpdate()

        // Attach stream to video element
        const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement
        if (video) {
          attachMediaStream(video, stream)
        }
      })
    )
  }

  /**
   * Cleanup all subscriptions
   */
  private cleanupSubscriptions(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe())
    this.subscriptions = []
  }

  /**
   * Setup ResizeObserver for aspect ratio management
   */
  private setupResizeObserver(): void {
    const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement
    const paddingWrapper = this.shadowRoot?.querySelector('.padding-wrapper') as HTMLDivElement

    if (!video || !paddingWrapper) return

    // Observe the component host element
    this.resizeObserver = new ResizeObserver(
      debounce((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect
          this.updatePaddingWrapper(width, height, video, paddingWrapper)
        }
      }, 100)
    )

    this.resizeObserver.observe(this)

    // Also listen for video intrinsic dimension changes
    this.videoResizeHandler = () => {
      const { clientWidth, clientHeight } = this
      this.updatePaddingWrapper(clientWidth, clientHeight, video, paddingWrapper)
    }

    video.addEventListener('resize', this.videoResizeHandler)
  }

  /**
   * Update padding wrapper for aspect ratio
   */
  private updatePaddingWrapper(
    containerWidth: number,
    containerHeight: number,
    video: HTMLVideoElement,
    paddingWrapper: HTMLDivElement
  ): void {
    if (!video.videoWidth || !video.videoHeight) return

    const videoRatio = video.videoWidth / video.videoHeight
    const containerRatio = containerWidth / containerHeight

    // Calculate width to maintain aspect ratio
    if (videoRatio > containerRatio) {
      paddingWrapper.style.width = '100%'
    } else {
      paddingWrapper.style.width = `${containerHeight * videoRatio}px`
    }

    // Calculate padding bottom (aspect ratio trick)
    const maxPaddingBottom = (video.videoHeight / video.videoWidth) * 100
    const pb = (containerHeight / containerWidth) * 100
    paddingWrapper.style.paddingBottom = `${Math.min(pb, maxPaddingBottom)}%`
  }

  /**
   * Cleanup ResizeObserver
   */
  private cleanupResizeObserver(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect()
      this.resizeObserver = undefined
    }

    const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement
    if (video && this.videoResizeHandler) {
      video.removeEventListener('resize', this.videoResizeHandler)
      this.videoResizeHandler = undefined
    }
  }

  /**
   * Cleanup video element
   */
  private cleanupVideoElement(): void {
    const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement
    if (video) {
      detachMediaStream(video)
    }
  }

  /**
   * Render the component
   */
  render() {
    return html`
      <div class="mcu-content">
        <div class="padding-wrapper">
          <div class="mcu-wrapper">
            <video
              class="mcu-video"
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
    `
  }
}

/**
 * Declare global type for TypeScript
 */
declare global {
  interface HTMLElementTagNameMap {
    'call-media': CallMedia
  }
}
