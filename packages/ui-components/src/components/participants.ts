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
    }
  `

  /**
   * Consumes call context from parent call-media component
   */
  @consume({ context: callContext, subscribe: true })
  @property({ attribute: false })
  private _call?: Call

  /**
   * Current layout layers value from observable
   */
  private _layoutLayersValue: LayoutLayer[] = []

  /**
   * Self member ID for filtering
   */
  private _selfId?: string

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

    this._selfId = this._call.self?.id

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
   * Render member overlays (excluding self)
   */
  private renderMemberOverlays() {
    if (!this._layoutLayersValue || this._layoutLayersValue.length === 0) {
      return null
    }

    return this._layoutLayersValue
      .filter(layer => layer.member_id && layer.member_id !== this._selfId)
      .map(layer => this.renderOverlay(layer))
  }

  /**
   * Render individual member overlay
   */
  private renderOverlay(layer: LayoutLayer) {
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
    `

    return html`
      <div class="member-overlay member-overlay-${layer.member_id}" part="overlay" style="${style}">
        <span class="member-name" part="name"></span>
        <span class="member-indicators" part="indicators"></span>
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
