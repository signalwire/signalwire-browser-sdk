/**
 * Click to Call Component
 *
 * A single button widget to initiate calls to a preconfigured destination.
 * Shows minimal UI with call status, duration, and basic controls.
 *
 * @example
 * ```html
 * <sw-click-to-call
 *   destination="sip:support@example.com"
 *   .client=${subscriberClient}
 *   label="Call Support"
 * ></sw-click-to-call>
 * ```
 */

import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { Subscription, switchMap } from 'rxjs';
import type { Observable } from 'rxjs';

/**
 * Call status type
 */
export type ClickToCallStatus = 'idle' | 'connecting' | 'connected' | 'disconnecting' | 'error';

/**
 * Self participant interface for click-to-call component
 */
export interface ClickToCallSelf {
  audioMuted$: Observable<boolean>;
  mute(): Promise<void>;
  unmute(): Promise<void>;
}

/**
 * Call interface for click-to-call component
 */
export interface ClickToCallCall {
  status$: Observable<string>;
  hangup(): Promise<void>;
  self$?: Observable<ClickToCallSelf>;
  self?: ClickToCallSelf;
}

/**
 * Client interface for click-to-call component
 */
export interface ClickToCallClient {
  dial(
    destination: string,
    options?: { audio?: boolean; video?: boolean }
  ): Promise<ClickToCallCall>;
}

@customElement('sw-click-to-call')
export class ClickToCallComponent extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-primary: #044cf6;
      --sw-color-primary-hover: #0339c4;
      --sw-color-success: #10b981;
      --sw-color-success-hover: #0ea472;
      --sw-color-danger: #ef4444;
      --sw-color-danger-hover: #dc2626;
      --sw-color-warning: #f59e0b;
      --sw-color-text: #1f2937;
      --sw-color-text-muted: #6b7280;
      --sw-color-text-inverse: #ffffff;
      --sw-color-background: #ffffff;
      --sw-color-background-hover: #f3f4f6;
      --sw-color-border: #e5e7eb;
      --sw-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --sw-font-size-sm: 12px;
      --sw-font-size-base: 14px;
      --sw-font-size-lg: 16px;
      --sw-space-1: 4px;
      --sw-space-2: 8px;
      --sw-space-3: 12px;
      --sw-space-4: 16px;
      --sw-border-radius: 8px;
      --sw-border-radius-full: 9999px;

      display: inline-block;
      font-family: var(--sw-font-family);
    }

    /* Dark mode support */
    :host([data-theme='dark']) {
      --sw-color-text: #f9fafb;
      --sw-color-text-muted: #9ca3af;
      --sw-color-background: #1f2937;
      --sw-color-background-hover: #374151;
      --sw-color-border: #374151;
    }

    @media (prefers-color-scheme: dark) {
      :host(:not([data-theme='light'])) {
        --sw-color-text: #f9fafb;
        --sw-color-text-muted: #9ca3af;
        --sw-color-background: #1f2937;
        --sw-color-background-hover: #374151;
        --sw-color-border: #374151;
      }
    }

    .container {
      display: flex;
      flex-direction: column;
      gap: var(--sw-space-2);
    }

    /* Idle state - call button */
    .call-button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--sw-space-2);
      padding: var(--sw-space-3) var(--sw-space-4);
      min-width: 120px;
      min-height: 44px;
      background: var(--sw-color-success);
      color: var(--sw-color-text-inverse);
      border: none;
      border-radius: var(--sw-border-radius);
      font-family: var(--sw-font-family);
      font-size: var(--sw-font-size-lg);
      font-weight: 600;
      cursor: pointer;
      transition:
        background-color 0.15s ease,
        transform 0.1s ease;
    }

    .call-button:hover {
      background: var(--sw-color-success-hover);
    }

    .call-button:active {
      transform: scale(0.98);
    }

    .call-button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .call-button svg {
      width: 20px;
      height: 20px;
    }

    /* Connected state - expanded controls */
    .active-call {
      display: flex;
      flex-direction: column;
      gap: var(--sw-space-3);
      padding: var(--sw-space-4);
      background: var(--sw-color-background);
      border: 1px solid var(--sw-color-border);
      border-radius: var(--sw-border-radius);
      min-width: 200px;
    }

    .status-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-space-3);
    }

    .status {
      display: flex;
      align-items: center;
      gap: var(--sw-space-2);
      font-size: var(--sw-font-size-base);
      color: var(--sw-color-text);
    }

    .status-indicator {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--sw-color-success);
    }

    .status-indicator.connecting {
      background: var(--sw-color-warning);
      animation: pulse 1.5s ease-in-out infinite;
    }

    .status-indicator.error {
      background: var(--sw-color-danger);
    }

    @keyframes pulse {
      0%,
      100% {
        opacity: 1;
      }
      50% {
        opacity: 0.5;
      }
    }

    .duration {
      font-variant-numeric: tabular-nums;
      color: var(--sw-color-text-muted);
      font-size: var(--sw-font-size-sm);
    }

    .controls-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--sw-space-2);
    }

    .control-button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      background: var(--sw-color-background-hover);
      border: 1px solid var(--sw-color-border);
      border-radius: var(--sw-border-radius-full);
      cursor: pointer;
      color: var(--sw-color-text);
      transition: background-color 0.15s ease;
    }

    .control-button:hover {
      background: var(--sw-color-border);
    }

    .control-button.active {
      background: var(--sw-color-danger);
      border-color: var(--sw-color-danger);
      color: var(--sw-color-text-inverse);
    }

    .control-button svg {
      width: 20px;
      height: 20px;
    }

    .hangup-button {
      background: var(--sw-color-danger);
      border-color: var(--sw-color-danger);
      color: var(--sw-color-text-inverse);
    }

    .hangup-button:hover {
      background: var(--sw-color-danger-hover);
    }

    /* Error state */
    .error-message {
      color: var(--sw-color-danger);
      font-size: var(--sw-font-size-sm);
      text-align: center;
    }
  `;

  /**
   * Client for initiating calls (SubscriberClient)
   */
  @property({ attribute: false })
  client: ClickToCallClient | null = null;

  /**
   * Destination address to call
   */
  @property({ type: String })
  destination: string = '';

  /**
   * Button label when idle
   */
  @property({ type: String })
  label: string = 'Call';

  /**
   * Audio-only mode (no video)
   */
  @property({ type: Boolean, attribute: 'audio-only' })
  audioOnly: boolean = true;

  /**
   * Current call status
   */
  @state()
  private status: ClickToCallStatus = 'idle';

  /**
   * Current call object
   */
  @state()
  private call: ClickToCallCall | null = null;

  /**
   * Is audio muted
   */
  @state()
  private audioMuted: boolean = false;

  /**
   * Self participant reference for mute/unmute operations
   */
  private selfParticipant: ClickToCallSelf | null = null;

  /**
   * Call duration in seconds
   */
  @state()
  private callDuration: number = 0;

  /**
   * Error message
   */
  @state()
  private errorMessage: string = '';

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = [];

  /**
   * Duration timer interval
   */
  private durationInterval: number | null = null;

  /**
   * Call start time
   */
  private callStartTime: number | null = null;

  disconnectedCallback() {
    super.disconnectedCallback();
    this.cleanup();
  }

  private async initiateCall() {
    if (!this.client || !this.destination) {
      this.errorMessage = 'No client or destination configured';
      this.status = 'error';
      return;
    }

    try {
      this.status = 'connecting';
      this.errorMessage = '';

      // Dispatch dial event
      this.dispatchEvent(
        new CustomEvent('sw-dial', {
          detail: { destination: this.destination },
          bubbles: true,
          composed: true
        })
      );

      const call = await this.client.dial(this.destination, {
        audio: true,
        video: !this.audioOnly
      });

      this.call = call;
      this.subscribeToCall(call);
    } catch (error) {
      this.status = 'error';
      this.errorMessage = error instanceof Error ? error.message : 'Failed to connect';
      console.error('Click-to-call error:', error);
    }
  }

  private subscribeToCall(call: ClickToCallCall) {
    // Subscribe to status
    if (call.status$) {
      const statusSub = call.status$.subscribe((status) => {
        if (status === 'active' || status === 'connected') {
          this.status = 'connected';
          this.startDurationTimer();
        } else if (status === 'disconnecting') {
          this.status = 'disconnecting';
        } else if (status === 'disconnected' || status === 'destroyed' || status === 'failed') {
          this.handleCallEnded();
        }
      });
      this.subscriptions.push(statusSub);
    }

    // Subscribe to self$ observable to get audioMuted$ updates when self becomes available
    if (call.self$) {
      const selfSub = call.self$
        .pipe(
          switchMap((self) => {
            this.selfParticipant = self;
            return self.audioMuted$;
          })
        )
        .subscribe((muted) => {
          this.audioMuted = muted;
        });
      this.subscriptions.push(selfSub);
    }
  }

  private startDurationTimer() {
    this.callStartTime = Date.now();
    this.callDuration = 0;

    this.durationInterval = window.setInterval(() => {
      if (this.callStartTime) {
        this.callDuration = Math.floor((Date.now() - this.callStartTime) / 1000);
      }
    }, 1000);
  }

  private stopDurationTimer() {
    if (this.durationInterval) {
      clearInterval(this.durationInterval);
      this.durationInterval = null;
    }
    this.callStartTime = null;
  }

  private formatDuration(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  private handleCallEnded() {
    this.cleanup();
    this.status = 'idle';
    this.call = null;
    this.selfParticipant = null;
    this.audioMuted = false;
    this.callDuration = 0;

    this.dispatchEvent(
      new CustomEvent('sw-hangup', {
        bubbles: true,
        composed: true
      })
    );
  }

  private async toggleMute() {
    if (!this.selfParticipant) return;

    try {
      if (this.audioMuted) {
        await this.selfParticipant.unmute();
      } else {
        await this.selfParticipant.mute();
      }

      this.dispatchEvent(
        new CustomEvent('sw-mute-toggle', {
          detail: { muted: !this.audioMuted },
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to toggle mute:', error);
    }
  }

  private async hangup() {
    if (!this.call) return;

    try {
      this.status = 'disconnecting';
      await this.call.hangup();
    } catch (error) {
      console.error('Failed to hangup:', error);
      this.handleCallEnded();
    }
  }

  private cleanup() {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subscriptions = [];
    this.stopDurationTimer();
  }

  private renderIdleState() {
    return html`
      <button
        class="call-button"
        part="button"
        @click=${this.initiateCall}
        ?disabled=${!this.client || !this.destination}
        aria-label="${this.label}"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <path
            d="M6.62 10.79c1.44 2.83 3.76 5.15 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
          />
        </svg>
        ${this.label}
      </button>
    `;
  }

  private renderConnectingState() {
    return html`
      <div class="active-call" part="controls">
        <div class="status-row">
          <div class="status" part="status">
            <span class="status-indicator connecting"></span>
            Connecting...
          </div>
        </div>
      </div>
    `;
  }

  private renderConnectedState() {
    return html`
      <div class="active-call" part="controls">
        <div class="status-row">
          <div class="status" part="status">
            <span class="status-indicator"></span>
            Connected
          </div>
          <span class="duration" part="duration">${this.formatDuration(this.callDuration)}</span>
        </div>
        <div class="controls-row">
          <button
            class="control-button ${this.audioMuted ? 'active' : ''}"
            @click=${this.toggleMute}
            aria-label="${this.audioMuted ? 'Unmute' : 'Mute'}"
            aria-pressed="${this.audioMuted}"
          >
            ${this.audioMuted
              ? html`<svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path
                    d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"
                  />
                </svg>`
              : html`<svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path
                    d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"
                  />
                </svg>`}
          </button>
          <button class="control-button hangup-button" @click=${this.hangup} aria-label="Hang up">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z"
              />
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  private renderErrorState() {
    return html`
      <div class="container" part="container">
        ${this.renderIdleState()}
        ${this.errorMessage ? html`<div class="error-message">${this.errorMessage}</div>` : null}
      </div>
    `;
  }

  render() {
    if (this.status === 'error') {
      return this.renderErrorState();
    }

    if (this.status === 'connecting') {
      return html` <div class="container" part="container">${this.renderConnectingState()}</div> `;
    }

    if (this.status === 'connected' || this.status === 'disconnecting') {
      return html` <div class="container" part="container">${this.renderConnectedState()}</div> `;
    }

    return html` <div class="container" part="container">${this.renderIdleState()}</div> `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-click-to-call': ClickToCallComponent;
  }
}
