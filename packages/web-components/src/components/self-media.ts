/**
 * Self Media Component
 *
 * Renders local video overlay with positioning from layoutLayers.
 * Supports optional mirror transform for the video element.
 *
 * @example
 * ```html
 * <self-media mirror=${true}></self-media>
 * ```
 */

import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { consume } from '@lit/context';
import { Subscription } from 'rxjs';
import type { Call, LayoutLayer } from '../types/index.js';
import { getSelfId } from '../types/index.js';
import { callContext } from '../context/call-context.js';

@customElement('sw-self-media')
export class SelfMedia extends LitElement {
  static styles = css`
    :host {
      display: contents; /* Doesn't create a box, children inherit positioning */
    }

    .local-overlay {
      box-sizing: border-box;
    }

    video {
      display: block;
    }
  `;

  /**
   * Mirror the local video horizontally
   */
  @property({ type: Boolean }) mirror = false;

  /**
   * Consumes call context from parent call-media component
   */
  @consume({ context: callContext, subscribe: true })
  @property({ attribute: false })
  private _call?: Call;

  /**
   * Public call property for direct assignment (when not nested in sw-call-media)
   */
  @property({ attribute: false })
  set call(value: Call | undefined) {
    this._call = value;
    this.cleanupSubscriptions();
    this.setupSubscriptions();
  }
  get call(): Call | undefined {
    return this._call;
  }

  /**
   * Current local stream value from observable
   */
  private _localStreamValue: MediaStream | null = null;

  /**
   * Current layout layers value from observable
   */
  private _layoutLayersValue: LayoutLayer[] = [];

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = [];

  /**
   * Lifecycle: Component connected to DOM
   */
  connectedCallback() {
    super.connectedCallback();
    this.setupSubscriptions();
  }

  /**
   * Lifecycle: React to property/context changes
   */
  protected updated(changedProperties: Map<string, unknown>): void {
    super.updated(changedProperties);
    if (changedProperties.has('_call') && this._call) {
      // Clean up old subscriptions first
      this.cleanupSubscriptions();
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
  }

  /**
   * Subscribe to call observables
   */
  private setupSubscriptions(): void {
    // Continue observing even if _call is undefined initially
    // This allows component to react when call becomes available
    if (!this._call) return;

    // Subscribe to local stream
    this.subscriptions.push(
      this._call.localStream$.subscribe((stream: MediaStream | null) => {
        this._localStreamValue = stream;
        this.requestUpdate();
      })
    );

    // Subscribe to layout layers
    this.subscriptions.push(
      this._call.layoutLayers$.subscribe((layers: LayoutLayer[]) => {
        this._layoutLayersValue = layers;
        this.requestUpdate();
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
   * Find self layer in layout layers
   */
  private getSelfLayer(): LayoutLayer | undefined {
    // Get selfId dynamically from call.self to handle cases where self is available after subscription setup
    const selfId = getSelfId(this._call);
    return this._layoutLayersValue.find((layer) => layer.member_id === selfId);
  }

  /**
   * Render the component
   */
  render() {
    const layer = this.getSelfLayer();

    // Skip rendering but continue observing - return null allows reactive updates
    if (!layer) return null;

    const style = `
      position: absolute;
      top: ${layer.y}%;
      left: ${layer.x}%;
      width: ${layer.width}%;
      height: ${layer.height}%;
      opacity: ${layer.visible ? 1 : 0};
      overflow: hidden;
      transition: top 0.3s ease, left 0.3s ease, width 0.3s ease, height 0.3s ease, opacity 0.3s ease;
      pointer-events: none;
    `;

    const videoStyle = this.mirror
      ? 'transform: scale(-1, 1); -webkit-transform: scale(-1, 1);'
      : '';

    return html`
      <div class="local-overlay" part="container" style="${style}">
        <video
          class="local-video"
          part="video"
          style="width: 100%; height: 100%; object-fit: cover; ${videoStyle}"
          autoplay
          playsinline
          muted
          disablePictureInPicture
          .srcObject=${this._localStreamValue}
        ></video>
      </div>
    `;
  }
}

/**
 * Declare global type for TypeScript
 */
declare global {
  interface HTMLElementTagNameMap {
    'sw-self-media': SelfMedia;
  }
}
