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

import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { consume } from '@lit/context';
import { Subscription } from 'rxjs';
import type { Call, LayoutLayer, Participant } from '../types/index.js';
import { getSelfId, castParticipants } from '../types/index.js';
import { callContext } from '../context/call-context.js';

@customElement('sw-participants')
export class Participants extends LitElement {
  static styles = css`
    :host {
      display: contents; /* Doesn't create a box, children inherit positioning */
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

    /* Circular menu trigger button */
    .menu-trigger {
      position: absolute;
      top: 12px;
      left: 12px;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.6);
      border: 2px solid rgba(255, 255, 255, 0.3);
      color: white;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition:
        background 0.2s ease,
        transform 0.2s ease,
        border-color 0.2s ease;
      z-index: 20;
    }

    .menu-trigger:hover {
      background: rgba(0, 0, 0, 0.8);
      border-color: rgba(255, 255, 255, 0.6);
      transform: scale(1.1);
    }

    .menu-trigger:focus {
      outline: none;
      border-color: #044cf6;
      box-shadow: 0 0 0 3px rgba(4, 78, 246, 0.4);
    }

    .menu-trigger svg {
      width: 20px;
      height: 20px;
    }

    /* Dropdown menu */
    .menu-dropdown {
      position: absolute;
      top: 12px;
      left: 56px;
      background: rgba(31, 41, 55, 0.95);
      backdrop-filter: blur(8px);
      border-radius: 8px;
      padding: 8px 0;
      min-width: 160px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      z-index: 30;
      opacity: 0;
      visibility: hidden;
      transform: translateX(-10px);
      transition:
        opacity 0.2s ease,
        transform 0.2s ease,
        visibility 0.2s ease;
    }

    .menu-dropdown.open {
      opacity: 1;
      visibility: visible;
      transform: translateX(0);
    }

    .menu-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      color: white;
      font-size: 14px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      cursor: pointer;
      transition: background 0.15s ease;
      border: none;
      background: none;
      width: 100%;
      text-align: left;
    }

    .menu-item:hover {
      background: rgba(255, 255, 255, 0.1);
    }

    .menu-item svg {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }

    .menu-item.danger {
      color: #ef4444;
    }

    .menu-item.danger:hover {
      background: rgba(239, 68, 68, 0.2);
    }
  `;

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
   * Current layout layers value from observable
   */
  private _layoutLayersValue: LayoutLayer[] = [];

  /**
   * Current participants from observable
   */
  private _participantsValue: Participant[] = [];

  /**
   * ID of participant with open menu
   */
  @state()
  private _openMenuId: string | null = null;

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

    this.subscriptions.push(
      this._call.layoutLayers$.subscribe((layers: LayoutLayer[]) => {
        this._layoutLayersValue = layers;
        this.requestUpdate();
      })
    );

    // Subscribe to participants for menu actions
    if (this._call.participants$) {
      this.subscriptions.push(
        this._call.participants$.subscribe((participants: unknown[]) => {
          this._participantsValue = castParticipants(participants);
          this.requestUpdate();
        })
      );
    }

    // Close menu on outside click
    this._handleOutsideClick = this._handleOutsideClick.bind(this);
    document.addEventListener('click', this._handleOutsideClick);
  }

  /**
   * Handle click outside menu to close it
   */
  private _handleOutsideClick(e: Event): void {
    const target = e.target as Element;
    if (!target.closest('.menu-trigger') && !target.closest('.menu-dropdown')) {
      this._openMenuId = null;
    }
  }

  /**
   * Toggle menu for a participant
   */
  private _toggleMenu(memberId: string, e: Event): void {
    e.stopPropagation();
    this._openMenuId = this._openMenuId === memberId ? null : memberId;
  }

  /**
   * Get participant by member ID
   */
  private _getParticipant(memberId: string): Participant | undefined {
    return this._participantsValue.find((p) => p.id === memberId);
  }

  /**
   * Handle mute audio action
   */
  private async _handleMuteAudio(memberId: string, e: Event): Promise<void> {
    e.stopPropagation();
    const participant = this._getParticipant(memberId);
    if (!participant) return;

    try {
      if (participant.audioMuted && participant.unmute) {
        await participant.unmute();
      } else if (!participant.audioMuted && participant.mute) {
        await participant.mute();
      }
      this.dispatchEvent(
        new CustomEvent('sw-participant-mute-audio', {
          detail: { participant, memberId },
          bubbles: true,
          composed: true
        })
      );
    } catch {
      // Silently handle error
    }
    this._openMenuId = null;
  }

  /**
   * Handle mute video action
   */
  private async _handleMuteVideo(memberId: string, e: Event): Promise<void> {
    e.stopPropagation();
    const participant = this._getParticipant(memberId);
    if (!participant) return;

    try {
      if (participant.videoMuted && participant.unmuteVideo) {
        await participant.unmuteVideo();
      } else if (!participant.videoMuted && participant.muteVideo) {
        await participant.muteVideo();
      }
      this.dispatchEvent(
        new CustomEvent('sw-participant-mute-video', {
          detail: { participant, memberId },
          bubbles: true,
          composed: true
        })
      );
    } catch {
      // Silently handle error
    }
    this._openMenuId = null;
  }

  /**
   * Handle remove participant action
   */
  private async _handleRemove(memberId: string, e: Event): Promise<void> {
    e.stopPropagation();
    const participant = this._getParticipant(memberId);
    if (!participant?.remove) return;

    try {
      await participant.remove();
      this.dispatchEvent(
        new CustomEvent('sw-participant-remove', {
          detail: { participant, memberId },
          bubbles: true,
          composed: true
        })
      );
    } catch {
      // Silently handle error
    }
    this._openMenuId = null;
  }

  /**
   * Cleanup all subscriptions
   */
  private cleanupSubscriptions(): void {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subscriptions = [];
    document.removeEventListener('click', this._handleOutsideClick);
  }

  /**
   * Render member overlays for all participants
   */
  private renderMemberOverlays() {
    if (!this._layoutLayersValue || this._layoutLayersValue.length === 0) {
      return null;
    }

    // Get selfId dynamically from call.self to handle cases where self is available after subscription setup
    const selfId = getSelfId(this._call);

    return this._layoutLayersValue
      .filter((layer) => layer.member_id)
      .map((layer) => this.renderOverlay(layer, layer.member_id === selfId));
  }

  /**
   * Render menu button SVG icon (three dots)
   */
  private renderMenuIcon() {
    return html`
      <svg viewBox="0 0 24 24" fill="currentColor">
        <circle cx="12" cy="6" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="12" cy="18" r="2" />
      </svg>
    `;
  }

  /**
   * Render menu dropdown for a participant
   */
  private renderMenuDropdown(memberId: string) {
    const participant = this._getParticipant(memberId);
    const isOpen = this._openMenuId === memberId;

    return html`
      <div class="menu-dropdown ${isOpen ? 'open' : ''}">
        <button
          class="menu-item"
          @click=${(e: Event) => this._handleMuteAudio(memberId, e)}
          aria-label="${participant?.audioMuted ? 'Unmute audio' : 'Mute audio'}"
        >
          ${participant?.audioMuted
            ? html`<svg viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"
                />
              </svg>`
            : html`<svg viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"
                />
              </svg>`}
          ${participant?.audioMuted ? 'Unmute' : 'Mute'}
        </button>
        <button
          class="menu-item"
          @click=${(e: Event) => this._handleMuteVideo(memberId, e)}
          aria-label="${participant?.videoMuted ? 'Enable video' : 'Disable video'}"
        >
          ${participant?.videoMuted
            ? html`<svg viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M21 6.5l-4 4V7c0-.55-.45-1-1-1H9.82L21 17.18V6.5zM3.27 2L2 3.27 4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.54-.18L19.73 21 21 19.73 3.27 2z"
                />
              </svg>`
            : html`<svg viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"
                />
              </svg>`}
          ${participant?.videoMuted ? 'Enable video' : 'Disable video'}
        </button>
        <button
          class="menu-item danger"
          @click=${(e: Event) => this._handleRemove(memberId, e)}
          aria-label="Remove participant"
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path
              d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
            />
          </svg>
          Remove
        </button>
      </div>
    `;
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
      overflow: visible;
      transition: top 0.3s ease, left 0.3s ease, width 0.3s ease, height 0.3s ease, opacity 0.3s ease;
      pointer-events: auto;
      z-index: 10;
    `;

    // member_id is guaranteed to exist by the filter in renderMemberOverlays
    const memberId = layer.member_id!;
    const classes = `member-overlay member-overlay-${memberId}${isSelf ? ' is-self' : ''}`;

    return html`
      <div class="${classes}" part="overlay" style="${style}">
        ${!isSelf
          ? html`
              <button
                class="menu-trigger"
                part="menu-trigger"
                @click=${(e: Event) => this._toggleMenu(memberId, e)}
                aria-label="Participant menu"
                aria-expanded="${this._openMenuId === memberId}"
                aria-haspopup="menu"
              >
                ${this.renderMenuIcon()}
              </button>
              ${this.renderMenuDropdown(memberId)}
            `
          : null}
        <span class="member-name" part="name"></span>
        <span class="member-indicators" part="indicators"></span>
        <slot name="controls-${memberId}"></slot>
      </div>
    `;
  }

  /**
   * Render the component
   */
  render() {
    return html`
      ${this.renderMemberOverlays()}
      <slot></slot>
    `;
  }
}

/**
 * Declare global type for TypeScript
 */
declare global {
  interface HTMLElementTagNameMap {
    'sw-participants': Participants;
  }
}
