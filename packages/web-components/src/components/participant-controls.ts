/**
 * Participant Controls Component
 *
 * Individual participant control panel with actions like mute, remove,
 * volume control, and pin/spotlight.
 *
 * @example
 * ```html
 * <sw-participant-controls
 *   .participant=${participant}
 *   .capabilities=${['memberMuteAudio', 'memberRemove']}
 * ></sw-participant-controls>
 * ```
 */

import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { Subscription } from 'rxjs';
import type { Observable } from 'rxjs';

/**
 * Participant interface for controls component
 */
export interface ControlParticipant {
  id: string;
  name$?: Observable<string>;
  audioMuted$?: Observable<boolean>;
  videoMuted$?: Observable<boolean>;
  mute?(): Promise<void>;
  unmute?(): Promise<void>;
  muteVideo?(): Promise<void>;
  unmuteVideo?(): Promise<void>;
  remove?(): Promise<void>;
}

@customElement('sw-participant-controls')
export class ParticipantControlsComponent extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-primary: #044cf6;
      --sw-color-primary-hover: #0339c4;
      --sw-color-success: #10b981;
      --sw-color-danger: #ef4444;
      --sw-color-danger-hover: #dc2626;
      --sw-color-warning: #f59e0b;
      --sw-color-text: #1f2937;
      --sw-color-text-muted: #6b7280;
      --sw-color-text-inverse: #ffffff;
      --sw-color-background: #ffffff;
      --sw-color-background-hover: #f3f4f6;
      --sw-color-background-active: #e5e7eb;
      --sw-color-border: #e5e7eb;
      --sw-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --sw-font-size-xs: 11px;
      --sw-font-size-sm: 12px;
      --sw-font-size-base: 14px;
      --sw-space-1: 4px;
      --sw-space-2: 8px;
      --sw-space-3: 12px;
      --sw-space-4: 16px;
      --sw-border-radius: 8px;

      display: block;
      font-family: var(--sw-font-family);
    }

    /* Dark mode support */
    :host([data-theme='dark']) {
      --sw-color-text: #f9fafb;
      --sw-color-text-muted: #9ca3af;
      --sw-color-background: #1f2937;
      --sw-color-background-hover: #374151;
      --sw-color-background-active: #4b5563;
      --sw-color-border: #374151;
    }

    @media (prefers-color-scheme: dark) {
      :host(:not([data-theme='light'])) {
        --sw-color-text: #f9fafb;
        --sw-color-text-muted: #9ca3af;
        --sw-color-background: #1f2937;
        --sw-color-background-hover: #374151;
        --sw-color-background-active: #4b5563;
        --sw-color-border: #374151;
      }
    }

    .container {
      display: flex;
      flex-direction: column;
      gap: var(--sw-space-2);
      padding: var(--sw-space-3);
      background: var(--sw-color-background);
      border: 1px solid var(--sw-color-border);
      border-radius: var(--sw-border-radius);
      min-width: 200px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    }

    .header {
      display: flex;
      align-items: center;
      gap: var(--sw-space-2);
      padding-bottom: var(--sw-space-2);
      border-bottom: 1px solid var(--sw-color-border);
    }

    .participant-name {
      flex: 1;
      font-size: var(--sw-font-size-base);
      font-weight: 500;
      color: var(--sw-color-text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .actions {
      display: flex;
      flex-direction: column;
      gap: var(--sw-space-2);
    }

    .action-button {
      display: flex;
      align-items: center;
      gap: var(--sw-space-2);
      padding: var(--sw-space-2) var(--sw-space-3);
      background: var(--sw-color-background-hover);
      border: none;
      border-radius: var(--sw-border-radius);
      color: var(--sw-color-text);
      font-family: var(--sw-font-family);
      font-size: var(--sw-font-size-sm);
      cursor: pointer;
      transition: background-color 0.15s ease;
      text-align: left;
    }

    .action-button:hover {
      background: var(--sw-color-background-active);
    }

    .action-button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .action-button.active {
      background: var(--sw-color-danger);
      color: var(--sw-color-text-inverse);
    }

    .action-button.active:hover {
      background: var(--sw-color-danger-hover);
    }

    .action-button.danger {
      color: var(--sw-color-danger);
    }

    .action-button.danger:hover {
      background: var(--sw-color-danger);
      color: var(--sw-color-text-inverse);
    }

    .action-button svg {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }

    .volume-control {
      display: flex;
      flex-direction: column;
      gap: var(--sw-space-1);
    }

    .volume-label {
      display: flex;
      align-items: center;
      gap: var(--sw-space-2);
      font-size: var(--sw-font-size-sm);
      color: var(--sw-color-text-muted);
    }

    .volume-label svg {
      width: 14px;
      height: 14px;
    }

    .volume-slider {
      width: 100%;
      height: 4px;
      -webkit-appearance: none;
      appearance: none;
      background: var(--sw-color-border);
      border-radius: 2px;
      outline: none;
      cursor: pointer;
    }

    .volume-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 14px;
      height: 14px;
      background: var(--sw-color-primary);
      border-radius: 50%;
      cursor: pointer;
      transition: transform 0.1s ease;
    }

    .volume-slider::-webkit-slider-thumb:hover {
      transform: scale(1.2);
    }

    .volume-slider::-moz-range-thumb {
      width: 14px;
      height: 14px;
      background: var(--sw-color-primary);
      border-radius: 50%;
      border: none;
      cursor: pointer;
    }

    .no-actions {
      color: var(--sw-color-text-muted);
      font-size: var(--sw-font-size-sm);
      text-align: center;
      padding: var(--sw-space-2);
    }
  `;

  /**
   * Participant object to control
   */
  @property({ attribute: false })
  participant: ControlParticipant | null = null;

  /**
   * Available capabilities (actions user can perform)
   */
  @property({ attribute: false })
  capabilities: string[] = [];

  /**
   * Whether to show volume slider
   */
  @property({ type: Boolean, attribute: 'show-volume' })
  showVolume: boolean = false;

  /**
   * Whether to show pin/spotlight button
   */
  @property({ type: Boolean, attribute: 'show-pin' })
  showPin: boolean = false;

  /**
   * Current volume (0-100)
   */
  @state()
  private volume: number = 100;

  /**
   * Participant name
   */
  @state()
  private participantName: string = 'Participant';

  /**
   * Audio mute state
   */
  @state()
  private audioMuted: boolean = false;

  /**
   * Video mute state
   */
  @state()
  private videoMuted: boolean = false;

  /**
   * Is pinned/spotlighted
   */
  @state()
  private isPinned: boolean = false;

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = [];

  connectedCallback() {
    super.connectedCallback();
    this.subscribeToParticipant();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.cleanup();
  }

  updated(changedProperties: Map<string, unknown>) {
    if (changedProperties.has('participant')) {
      this.cleanup();
      this.subscribeToParticipant();
    }
  }

  private subscribeToParticipant() {
    if (!this.participant) return;

    if (this.participant.name$) {
      const nameSub = this.participant.name$.subscribe((name) => {
        this.participantName = name;
      });
      this.subscriptions.push(nameSub);
    }

    if (this.participant.audioMuted$) {
      const audioSub = this.participant.audioMuted$.subscribe((muted) => {
        this.audioMuted = muted;
      });
      this.subscriptions.push(audioSub);
    }

    if (this.participant.videoMuted$) {
      const videoSub = this.participant.videoMuted$.subscribe((muted) => {
        this.videoMuted = muted;
      });
      this.subscriptions.push(videoSub);
    }
  }

  private cleanup() {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subscriptions = [];
  }

  private get canMuteAudio(): boolean {
    return this.capabilities.includes('memberMuteAudio');
  }

  private get canMuteVideo(): boolean {
    return this.capabilities.includes('memberMuteVideo');
  }

  private get canRemove(): boolean {
    return this.capabilities.includes('memberRemove');
  }

  private get hasAnyCapability(): boolean {
    return (
      this.canMuteAudio || this.canMuteVideo || this.canRemove || this.showVolume || this.showPin
    );
  }

  private async handleToggleAudioMute() {
    if (!this.participant) return;

    try {
      if (this.audioMuted && this.participant.unmute) {
        await this.participant.unmute();
      } else if (!this.audioMuted && this.participant.mute) {
        await this.participant.mute();
      }

      this.dispatchEvent(
        new CustomEvent('sw-participant-mute-audio', {
          detail: { participant: this.participant, muted: !this.audioMuted },
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to toggle audio mute:', error);
    }
  }

  private async handleToggleVideoMute() {
    if (!this.participant) return;

    try {
      if (this.videoMuted && this.participant.unmuteVideo) {
        await this.participant.unmuteVideo();
      } else if (!this.videoMuted && this.participant.muteVideo) {
        await this.participant.muteVideo();
      }

      this.dispatchEvent(
        new CustomEvent('sw-participant-mute-video', {
          detail: { participant: this.participant, muted: !this.videoMuted },
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to toggle video mute:', error);
    }
  }

  private async handleRemove() {
    if (!this.participant?.remove) return;

    try {
      await this.participant.remove();

      this.dispatchEvent(
        new CustomEvent('sw-participant-remove', {
          detail: { participant: this.participant },
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      console.error('Failed to remove participant:', error);
    }
  }

  private handleVolumeChange(e: Event) {
    const input = e.target as HTMLInputElement;
    this.volume = parseInt(input.value, 10);

    this.dispatchEvent(
      new CustomEvent('sw-participant-volume', {
        detail: { participant: this.participant, volume: this.volume },
        bubbles: true,
        composed: true
      })
    );
  }

  private handleTogglePin() {
    this.isPinned = !this.isPinned;

    this.dispatchEvent(
      new CustomEvent('sw-participant-pin', {
        detail: { participant: this.participant, pinned: this.isPinned },
        bubbles: true,
        composed: true
      })
    );
  }

  render() {
    return html`
      <div class="container" part="container">
        <div class="header">
          <span class="participant-name">${this.participantName}</span>
        </div>

        <div class="actions">
          ${!this.hasAnyCapability
            ? html`<div class="no-actions">No actions available</div>`
            : null}
          ${this.canMuteAudio
            ? html`
                <button
                  class="action-button ${this.audioMuted ? 'active' : ''}"
                  part="action-button"
                  @click=${this.handleToggleAudioMute}
                  aria-label="${this.audioMuted ? 'Unmute audio' : 'Mute audio'}"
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
                          d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
                        />
                      </svg>`}
                  ${this.audioMuted ? 'Unmute' : 'Mute'}
                </button>
              `
            : null}
          ${this.canMuteVideo
            ? html`
                <button
                  class="action-button ${this.videoMuted ? 'active' : ''}"
                  part="action-button"
                  @click=${this.handleToggleVideoMute}
                  aria-label="${this.videoMuted ? 'Unmute video' : 'Mute video'}"
                >
                  ${this.videoMuted
                    ? html`<svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path
                          d="M21 6.5l-4 4V7c0-.55-.45-1-1-1H9.82L21 17.18V6.5zM3.27 2L2 3.27 4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.54-.18L19.73 21 21 19.73 3.27 2z"
                        />
                      </svg>`
                    : html`<svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path
                          d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"
                        />
                      </svg>`}
                  ${this.videoMuted ? 'Enable video' : 'Disable video'}
                </button>
              `
            : null}
          ${this.showVolume
            ? html`
                <div class="volume-control" part="slider">
                  <label class="volume-label">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                      <path
                        d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"
                      />
                    </svg>
                    Volume: ${this.volume}%
                  </label>
                  <input
                    type="range"
                    class="volume-slider"
                    min="0"
                    max="100"
                    .value=${String(this.volume)}
                    @input=${this.handleVolumeChange}
                    aria-label="Participant volume"
                  />
                </div>
              `
            : null}
          ${this.showPin
            ? html`
                <button
                  class="action-button ${this.isPinned ? 'active' : ''}"
                  part="action-button"
                  @click=${this.handleTogglePin}
                  aria-label="${this.isPinned ? 'Unpin' : 'Pin'}"
                  aria-pressed="${this.isPinned}"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                  </svg>
                  ${this.isPinned ? 'Unpin' : 'Pin'}
                </button>
              `
            : null}
          ${this.canRemove
            ? html`
                <button
                  class="action-button danger"
                  part="action-button"
                  @click=${this.handleRemove}
                  aria-label="Remove participant"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                    <path
                      d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
                    />
                  </svg>
                  Remove
                </button>
              `
            : null}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-participant-controls': ParticipantControlsComponent;
  }
}
