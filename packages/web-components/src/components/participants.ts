/**
 * Participants Component
 *
 * Renders member overlays based on layoutLayers from the call context.
 * Excludes self member and provides slot for <self-media> child component.
 *
 * @example
 * ```html
 * <participants>
 *   <self-media mirror=${true}></self-media>
 * </participants>
 * ```
 */

import { LitElement, html, css } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { consume } from '@lit/context'
import { Subscription } from 'rxjs'
import type { Call, LayoutLayer } from '../types/index.js'
import { callContext } from '../context/call-context.js'

@customElement('sw-participants')
export class Participants extends LitElement {
  static styles = css`
    :host {
      display: contents;  /* Doesn't create a box, children inherit positioning */
    }

    .member-overlay {
      box-sizing: border-box;
      /* Thick inset box-shadow with semi-transparent background for debugging */
      box-shadow: inset 0 0 0 8px rgba(255, 0, 0, 0.8);
      background-color: rgba(255, 0, 0, 0.1);
    }

    .member-overlay.is-self {
      /* Self overlay uses blue border to distinguish from other participants */
      box-shadow: inset 0 0 0 8px rgba(0, 0, 255, 0.8);
      background-color: rgba(0, 0, 255, 0.1);
    }
  `

  /**
   * Consumes call context from parent call-media component
   */
  @consume({ context: callContext, subscribe: true })
  @property({ attribute: false })
  private _call?: Call

  /**
   * Public call property for direct assignment (when not nested in sw-call-media)
   */
  @property({ attribute: false })
  set call(value: Call | undefined) {
    this._call = value
    this.cleanupSubscriptions()
    this.setupSubscriptions()
  }
  get call(): Call | undefined {
    return this._call
  }

  /**
   * Current layout layers value from observable
   */
  private _layoutLayersValue: LayoutLayer[] = []

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = []

  /**
   * Lifecycle: Component connected to DOM
   */
  connectedCallback() {
    super.connectedCallback()
    this.setupSubscriptions()
  }

  /**
   * Lifecycle: React to property/context changes
   */
  protected updated(changedProperties: Map<string, unknown>): void {
    super.updated(changedProperties)
    if (changedProperties.has('_call') && this._call) {
      // Clean up old subscriptions first
      this.cleanupSubscriptions()
      // Set up new subscriptions
      this.setupSubscriptions()
    }
  }

  /**
   * Lifecycle: Component disconnected from DOM
   */
  disconnectedCallback() {
    super.disconnectedCallback()
    this.cleanupSubscriptions()
  }

  /**
   * Subscribe to call observables
   */
  private setupSubscriptions(): void {
    // Continue observing even if _call is undefined initially
    // This allows component to react when call becomes available
    if (!this._call) return

    this.subscriptions.push(
      this._call.layoutLayers$.subscribe((layers) => {
        this._layoutLayersValue = layers
        this.requestUpdate()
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
   * Render member overlays for all participants
   */
  private renderMemberOverlays() {
    if (!this._layoutLayersValue || this._layoutLayersValue.length === 0) {
      return null
    }

    // Get selfId dynamically from call.self to handle cases where self is available after subscription setup
    const selfId = this._call?.self?.id

    return this._layoutLayersValue
      .filter(layer => layer.member_id)
      .map(layer => this.renderOverlay(layer, layer.member_id === selfId))
  }

  /**
   * Render individual member overlay
   */
  private renderOverlay(layer: LayoutLayer, isSelf: boolean = false) {
    const style = `
      position: absolute;
      top: ${layer.y}%;
      left: ${layer.x}%;
      width: ${layer.width}%;
      height: ${layer.height}%;
      opacity: ${layer.visible ? 1 : 0};
      overflow: hidden;
      transition: top 0.3s ease, left 0.3s ease, width 0.3s ease, height 0.3s ease, opacity 0.3s ease;
      pointer-events: auto;
      z-index: 10;
    `

    const classes = `member-overlay member-overlay-${layer.member_id}${isSelf ? ' is-self' : ''}`

    return html`
      <div class="${classes}" part="overlay" style="${style}">
        <span class="member-name" part="name"></span>
        <span class="member-indicators" part="indicators"></span>
        <slot name="controls-${layer.member_id}"></slot>
      </div>
    `
  }

  /**
   * Render the component
   */
  render() {
    return html`
      ${this.renderMemberOverlays()}
      <slot></slot>
    `
  }
}

/**
 * Declare global type for TypeScript
 */
declare global {
  interface HTMLElementTagNameMap {
    'sw-participants': Participants
  }
}
