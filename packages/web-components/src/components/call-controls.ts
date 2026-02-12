/**
 * Call Controls Component
 *
 * Responsive button bar for call actions. Displays mute audio, mute video,
 * screen share, and hangup buttons with states reflecting current call state.
 *
 * @example
 * ```html
 * <sw-call-controls .call=${call}></sw-call-controls>
 * ```
 */

import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { consume } from '@lit/context';
import { Subscription, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import { callContext } from '../context/index.js';

/**
 * Screen share status type
 */
export type ScreenShareStatus = 'inactive' | 'pending' | 'active';

/**
 * SelfParticipant interface for call controls
 */
export interface SelfParticipant {
  id: string;
  audioMuted$: Observable<boolean>;
  videoMuted$: Observable<boolean>;
  screenShareStatus$?: Observable<ScreenShareStatus>;
  mute: () => Promise<void>;
  unmute: () => Promise<void>;
  muteVideo: () => Promise<void>;
  unmuteVideo: () => Promise<void>;
  startScreenShare?: () => Promise<void>;
  stopScreenShare?: () => Promise<void>;
}

/**
 * Call interface for call controls
 */
export interface CallControlsCall {
  self?: SelfParticipant;
  self$?: Observable<SelfParticipant>;
  capabilities$?: Observable<string[]>;
  hangup: () => Promise<void>;
}

/**
 * Button type for controls
 */
type ControlButtonType = 'mute-audio' | 'mute-video' | 'screen-share' | 'hangup';

@customElement('sw-call-controls')
export class CallControls extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-primary: #044cf6;
      --sw-color-primary-hover: #0339c4;
      --sw-color-danger: #ef4444;
      --sw-color-danger-hover: #dc2626;
      --sw-color-background: #1a1a1a;
      --sw-color-surface: #2a2a2a;
      --sw-color-surface-hover: #3a3a3a;
      --sw-color-text: #ffffff;
      --sw-color-text-muted: #a0a0a0;
      --sw-color-border: #404040;
      --sw-color-active: #ef4444;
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
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--sw-space-3);
      padding: var(--sw-space-3);
      background: var(--sw-color-background);
      border-radius: var(--sw-border-radius);
      flex-wrap: wrap;
    }

    .container.vertical {
      flex-direction: column;
    }

    .control-button {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      min-width: 44px;
      min-height: 44px;
      padding: 0;
      background: var(--sw-color-surface);
      border: 1px solid var(--sw-color-border);
      border-radius: 50%;
      color: var(--sw-color-text);
      cursor: pointer;
      transition:
        background-color 0.2s ease,
        border-color 0.2s ease,
        transform 0.1s ease;
    }

    .control-button:hover:not(:disabled) {
      background: var(--sw-color-surface-hover);
      border-color: var(--sw-color-text-muted);
    }

    .control-button:focus {
      outline: none;
      box-shadow:
        0 0 0 2px var(--sw-color-background),
        0 0 0 4px var(--sw-color-primary);
    }

    .control-button:focus-visible {
      outline: 2px solid var(--sw-color-primary);
      outline-offset: 2px;
    }

    .control-button:active:not(:disabled) {
      transform: scale(0.95);
    }

    .control-button:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .control-button.active {
      background: var(--sw-color-active);
      border-color: var(--sw-color-active);
      color: white;
    }

    .control-button.active:hover:not(:disabled) {
      background: var(--sw-color-danger-hover);
      border-color: var(--sw-color-danger-hover);
    }

    .control-button.hangup {
      background: var(--sw-color-danger);
      border-color: var(--sw-color-danger);
      color: white;
    }

    .control-button.hangup:hover:not(:disabled) {
      background: var(--sw-color-danger-hover);
      border-color: var(--sw-color-danger-hover);
    }

    .control-button.screen-share.active {
      background: var(--sw-color-primary);
      border-color: var(--sw-color-primary);
    }

    .control-button.screen-share.active:hover:not(:disabled) {
      background: var(--sw-color-primary-hover);
      border-color: var(--sw-color-primary-hover);
    }

    .button-icon {
      width: 24px;
      height: 24px;
      flex-shrink: 0;
    }

    .tooltip {
      position: absolute;
      bottom: calc(100% + 8px);
      left: 50%;
      transform: translateX(-50%);
      padding: var(--sw-space-1) var(--sw-space-2);
      background: var(--sw-color-surface);
      border: 1px solid var(--sw-color-border);
      border-radius: 4px;
      font-size: 12px;
      white-space: nowrap;
      opacity: 0;
      visibility: hidden;
      transition:
        opacity 0.2s ease,
        visibility 0.2s ease;
      pointer-events: none;
      z-index: 10;
    }

    .tooltip::after {
      content: '';
      position: absolute;
      top: 100%;
      left: 50%;
      transform: translateX(-50%);
      border: 6px solid transparent;
      border-top-color: var(--sw-color-border);
    }

    .control-button:hover .tooltip,
    .control-button:focus .tooltip {
      opacity: 1;
      visibility: visible;
    }

    /* Vertical orientation tooltip positioning */
    .container.vertical .tooltip {
      bottom: auto;
      left: calc(100% + 8px);
      top: 50%;
      transform: translateY(-50%);
    }

    .container.vertical .tooltip::after {
      top: 50%;
      left: auto;
      right: 100%;
      transform: translateY(-50%);
      border: 6px solid transparent;
      border-right-color: var(--sw-color-border);
    }

    /* Overflow menu for responsive collapse */
    .overflow-menu {
      position: relative;
    }

    .overflow-button {
      display: none;
    }

    .overflow-content {
      display: none;
      position: absolute;
      bottom: calc(100% + 8px);
      right: 0;
      background: var(--sw-color-background);
      border: 1px solid var(--sw-color-border);
      border-radius: var(--sw-border-radius);
      padding: var(--sw-space-2);
      gap: var(--sw-space-2);
      flex-direction: column;
      z-index: 20;
    }

    .overflow-menu.open .overflow-content {
      display: flex;
    }

    /* Responsive collapse at small widths */
    @media (max-width: 320px) {
      .container:not(.vertical) > .control-button:not(.hangup):not(.overflow-button) {
        display: none;
      }

      .container:not(.vertical) .overflow-button {
        display: flex;
      }

      /* Ensure overflow content buttons remain visible when menu is open */
      .container:not(.vertical) .overflow-content .control-button {
        display: flex;
      }
    }

    /* Dark mode adjustments */
    @media (prefers-color-scheme: light) {
      :host {
        --sw-color-background: #ffffff;
        --sw-color-surface: #f5f5f5;
        --sw-color-surface-hover: #e5e5e5;
        --sw-color-text: #1a1a1a;
        --sw-color-text-muted: #666666;
        --sw-color-border: #d4d4d4;
      }
    }

    :host([data-theme='light']) {
      --sw-color-background: #ffffff;
      --sw-color-surface: #f5f5f5;
      --sw-color-surface-hover: #e5e5e5;
      --sw-color-text: #1a1a1a;
      --sw-color-text-muted: #666666;
      --sw-color-border: #d4d4d4;
    }
  `;

  /**
   * The call object - can be provided via property or context
   */
  @property({ type: Object }) call?: CallControlsCall;

  /**
   * Consume call from context if not provided as property
   */
  @consume({ context: callContext, subscribe: true })
  @state()
  private _contextCall?: CallControlsCall;

  /**
   * Orientation: horizontal (default) or vertical
   */
  @property({ type: String }) orientation: 'horizontal' | 'vertical' = 'horizontal';

  /**
   * Show tooltips on hover
   */
  @property({ type: Boolean, attribute: 'show-tooltips' }) showTooltips = true;

  /**
   * Current audio muted state
   */
  @state() private _audioMuted = false;

  /**
   * Current video muted state
   */
  @state() private _videoMuted = false;

  /**
   * Current screen share status
   */
  @state() private _screenShareStatus: ScreenShareStatus = 'inactive';

  /**
   * Available capabilities
   */
  @state() private _capabilities: string[] = [];

  /**
   * Is overflow menu open
   */
  @state() private _overflowOpen = false;

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = [];

  /**
   * Cached self participant reference for button handlers.
   * Marked as @state() to trigger re-render when self becomes available,
   * enabling the control buttons.
   */
  @state() private selfParticipant?: SelfParticipant;

  /**
   * Get the effective call (property or context)
   */
  private get effectiveCall(): CallControlsCall | undefined {
    return this.call || this._contextCall;
  }

  /**
   * Lifecycle: Component connected to DOM
   */
  connectedCallback() {
    super.connectedCallback();
    this.setupSubscriptions();
  }

  /**
   * Lifecycle: React to property changes
   */
  protected updated(changedProperties: Map<string, unknown>): void {
    super.updated(changedProperties);
    if (changedProperties.has('call') || changedProperties.has('_contextCall')) {
      this.cleanupSubscriptions();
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
    const call = this.effectiveCall;
    if (!call) return;

    // Use self$ observable if available (recommended for real calls)
    if (call.self$) {
      // Subscribe to self$ and switch to audioMuted$ when self becomes available
      const audioSub = call.self$
        .pipe(
          switchMap((self) => {
            this.selfParticipant = self;
            return self.audioMuted$;
          })
        )
        .subscribe((muted) => {
          this._audioMuted = muted;
        });
      this.subscriptions.push(audioSub);

      // Subscribe to videoMuted$
      const videoSub = call.self$.pipe(switchMap((self) => self.videoMuted$)).subscribe((muted) => {
        this._videoMuted = muted;
      });
      this.subscriptions.push(videoSub);

      // Subscribe to screenShareStatus$
      const screenShareSub = call.self$
        .pipe(switchMap((self) => self.screenShareStatus$ ?? of('inactive' as ScreenShareStatus)))
        .subscribe((status) => {
          this._screenShareStatus = status;
        });
      this.subscriptions.push(screenShareSub);
    } else if (call.self) {
      // Fallback for synchronous self (tests, mocks)
      this.selfParticipant = call.self;

      if (call.self.audioMuted$) {
        this.subscriptions.push(
          call.self.audioMuted$.subscribe((muted) => {
            this._audioMuted = muted;
          })
        );
      }
      if (call.self.videoMuted$) {
        this.subscriptions.push(
          call.self.videoMuted$.subscribe((muted) => {
            this._videoMuted = muted;
          })
        );
      }
      if (call.self.screenShareStatus$) {
        this.subscriptions.push(
          call.self.screenShareStatus$.subscribe((status) => {
            this._screenShareStatus = status;
          })
        );
      }
    }

    // Subscribe to capabilities
    if (call.capabilities$) {
      this.subscriptions.push(
        call.capabilities$.subscribe((caps) => {
          this._capabilities = caps;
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
    this.selfParticipant = undefined;
  }

  /**
   * Check if capability is available
   */
  private hasCapability(capability: string): boolean {
    // If no capabilities defined, assume all available
    if (!this._capabilities || this._capabilities.length === 0) {
      return true;
    }
    return this._capabilities.includes(capability);
  }

  /**
   * Handle mute audio toggle
   */
  private async handleMuteAudio(): Promise<void> {
    const self = this.selfParticipant ?? this.effectiveCall?.self;
    if (!self) return;

    // Capture the intended new state before calling the SDK
    const willBeMuted = !this._audioMuted;

    try {
      if (this._audioMuted) {
        await self.unmute();
      } else {
        await self.mute();
      }

      this.dispatchEvent(
        new CustomEvent('sw-mute-audio', {
          detail: { muted: willBeMuted },
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to toggle audio mute:', error);
    }
  }

  /**
   * Handle mute video toggle
   */
  private async handleMuteVideo(): Promise<void> {
    const self = this.selfParticipant ?? this.effectiveCall?.self;
    if (!self) return;

    // Capture the intended new state before calling the SDK
    const willBeMuted = !this._videoMuted;

    try {
      if (this._videoMuted) {
        await self.unmuteVideo();
      } else {
        await self.muteVideo();
      }

      this.dispatchEvent(
        new CustomEvent('sw-mute-video', {
          detail: { muted: willBeMuted },
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to toggle video mute:', error);
    }
  }

  /**
   * Handle screen share toggle
   */
  private async handleScreenShare(): Promise<void> {
    const self = this.selfParticipant ?? this.effectiveCall?.self;
    if (!self) return;

    // Capture the intended new state before calling the SDK
    const willBeActive = this._screenShareStatus !== 'active';

    try {
      if (this._screenShareStatus === 'active') {
        await self.stopScreenShare?.();
      } else {
        await self.startScreenShare?.();
      }

      this.dispatchEvent(
        new CustomEvent('sw-screen-share', {
          detail: { active: willBeActive },
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to toggle screen share:', error);
    }
  }

  /**
   * Handle hangup
   */
  private async handleHangup(): Promise<void> {
    const call = this.effectiveCall;
    if (!call) return;

    try {
      await call.hangup();

      this.dispatchEvent(
        new CustomEvent('sw-hangup', {
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to hangup:', error);
    }
  }

  /**
   * Toggle overflow menu
   */
  private toggleOverflow(): void {
    this._overflowOpen = !this._overflowOpen;
  }

  /**
   * Get tooltip text for button
   */
  private getTooltipText(type: ControlButtonType): string {
    switch (type) {
      case 'mute-audio':
        return this._audioMuted ? 'Unmute Audio' : 'Mute Audio';
      case 'mute-video':
        return this._videoMuted ? 'Turn On Camera' : 'Turn Off Camera';
      case 'screen-share':
        return this._screenShareStatus === 'active' ? 'Stop Sharing' : 'Share Screen';
      case 'hangup':
        return 'End Call';
    }
  }

  /**
   * Render button icon
   */
  private renderIcon(type: ControlButtonType) {
    switch (type) {
      case 'mute-audio':
        return this._audioMuted
          ? html`<svg class="button-icon" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"
              />
            </svg>`
          : html`<svg class="button-icon" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z"
              />
            </svg>`;

      case 'mute-video':
        return this._videoMuted
          ? html`<svg class="button-icon" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M21 6.5l-4 4V7c0-.55-.45-1-1-1H9.82L21 17.18V6.5zM3.27 2L2 3.27 4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.54-.18L19.73 21 21 19.73 3.27 2z"
              />
            </svg>`
          : html`<svg class="button-icon" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"
              />
            </svg>`;

      case 'screen-share':
        return this._screenShareStatus === 'active'
          ? html`<svg class="button-icon" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M21.22 18.02l2 2H24v-2h-2.78zm.77-2l.01-10c0-1.11-.9-2-2-2H7.22l5.23 5.23c.18-.04.36-.07.55-.1V7.02l4 3.73-1.58 1.47 5.54 5.54c.61-.33 1.03-.99 1.03-1.74zM2.39 1.73L1.11 3l1.54 1.54c-.4.36-.65.89-.65 1.48v10c0 1.1.89 2 2 2H0v2h18.13l2.71 2.71 1.27-1.27L2.39 1.73zM7 15.02c.31-1.48.92-2.95 2.07-4.06l1.59 1.59c-1.54.38-2.7 1.18-3.66 2.47z"
              />
            </svg>`
          : html`<svg class="button-icon" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6zm9 9v-4h3l-4-4-4 4h3v4h2z"
              />
            </svg>`;

      case 'hangup':
        return html`<svg class="button-icon" viewBox="0 0 24 24" fill="currentColor">
          <path
            d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z"
          />
        </svg>`;
    }
  }

  /**
   * Render a control button
   */
  private renderButton(
    type: ControlButtonType,
    options: {
      onClick: () => void;
      active?: boolean;
      disabled?: boolean;
      className?: string;
    }
  ) {
    const { onClick, active = false, disabled = false, className = '' } = options;
    const tooltipText = this.getTooltipText(type);

    return html`
      <button
        class="control-button ${type} ${active ? 'active' : ''} ${className}"
        part="button ${active ? 'button-active' : ''} ${disabled ? 'button-disabled' : ''}"
        aria-label="${tooltipText}"
        aria-pressed="${type !== 'hangup' ? active : nothing}"
        ?disabled=${disabled}
        @click=${onClick}
      >
        ${this.renderIcon(type)}
        ${this.showTooltips
          ? html` <span class="tooltip" part="tooltip">${tooltipText}</span> `
          : nothing}
      </button>
    `;
  }

  /**
   * Render the component
   */
  render() {
    const call = this.effectiveCall;
    const hasSelf = Boolean(this.selfParticipant ?? call?.self);

    // Check capabilities - server sends: self, member, vmuted, layout, digit, screenshare, device, lock, end
    // Having 'self' capability implies self-controls are available (mute audio/video)
    const hasSelfCapability = this.hasCapability('self');
    const canMuteAudio =
      hasSelfCapability || this.hasCapability('selfMuteAudio') || this.hasCapability('muteAudio');
    const canMuteVideo =
      hasSelfCapability ||
      this.hasCapability('vmuted') ||
      this.hasCapability('selfMuteVideo') ||
      this.hasCapability('muteVideo');
    const canScreenShare =
      (this.hasCapability('screenshare') || this.hasCapability('screenShare')) &&
      Boolean(this.selfParticipant?.startScreenShare ?? call?.self?.startScreenShare);
    const canHangup = true; // Always allow hangup

    return html`
      <div
        class="container ${this.orientation === 'vertical' ? 'vertical' : ''}"
        part="container"
        role="toolbar"
        aria-label="Call controls"
      >
        ${this.renderButton('mute-audio', {
          onClick: () => this.handleMuteAudio(),
          active: this._audioMuted,
          disabled: !hasSelf || !canMuteAudio
        })}
        ${this.renderButton('mute-video', {
          onClick: () => this.handleMuteVideo(),
          active: this._videoMuted,
          disabled: !hasSelf || !canMuteVideo
        })}
        ${this.renderButton('screen-share', {
          onClick: () => this.handleScreenShare(),
          active: this._screenShareStatus === 'active',
          disabled: !hasSelf || !canScreenShare
        })}
        ${this.renderButton('hangup', {
          onClick: () => this.handleHangup(),
          disabled: !call || !canHangup,
          className: 'hangup'
        })}

        <!-- Overflow menu for responsive collapse -->
        <div class="overflow-menu ${this._overflowOpen ? 'open' : ''}">
          <button
            class="control-button overflow-button"
            aria-label="More options"
            aria-expanded="${this._overflowOpen}"
            @click=${this.toggleOverflow}
          >
            <svg class="button-icon" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"
              />
            </svg>
          </button>
          <div class="overflow-content">
            ${this.renderButton('mute-audio', {
              onClick: () => this.handleMuteAudio(),
              active: this._audioMuted,
              disabled: !hasSelf || !canMuteAudio
            })}
            ${this.renderButton('mute-video', {
              onClick: () => this.handleMuteVideo(),
              active: this._videoMuted,
              disabled: !hasSelf || !canMuteVideo
            })}
            ${this.renderButton('screen-share', {
              onClick: () => this.handleScreenShare(),
              active: this._screenShareStatus === 'active',
              disabled: !hasSelf || !canScreenShare
            })}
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
    'sw-call-controls': CallControls;
  }
}
