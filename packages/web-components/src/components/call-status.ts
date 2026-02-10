/**
 * Call Status Component
 *
 * Displays current call state with status text and duration timer.
 * Shows animated indicators for transient states (connecting, ringing, disconnecting).
 *
 * @example
 * ```html
 * <sw-call-status .call=${call}></sw-call-status>
 * ```
 */

import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { consume } from '@lit/context';
import { Subscription } from 'rxjs';
import type { Observable } from 'rxjs';
import { callContext } from '../context/index.js';

/**
 * Call status types
 */
export type CallStatus =
  | 'idle'
  | 'connecting'
  | 'ringing'
  | 'connected'
  | 'disconnecting'
  | 'disconnected';

/**
 * Call interface for status component
 */
export interface CallStatusCall {
  status$: Observable<CallStatus>;
}

@customElement('sw-call-status')
export class CallStatusComponent extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-primary: #044cf6;
      --sw-color-success: #10b981;
      --sw-color-warning: #f59e0b;
      --sw-color-danger: #ef4444;
      --sw-color-text: #1f2937;
      --sw-color-text-muted: #6b7280;
      --sw-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --sw-font-size-sm: 14px;
      --sw-font-size-base: 16px;
      --sw-font-size-lg: 18px;
      --sw-space-1: 4px;
      --sw-space-2: 8px;
      --sw-space-3: 12px;
      --sw-border-radius: 8px;

      display: inline-flex;
      align-items: center;
      gap: var(--sw-space-2);
      font-family: var(--sw-font-family);
      font-size: var(--sw-font-size-base);
    }

    /* Dark mode support */
    :host([data-theme='dark']) {
      --sw-color-text: #f9fafb;
      --sw-color-text-muted: #9ca3af;
    }

    @media (prefers-color-scheme: dark) {
      :host(:not([data-theme='light'])) {
        --sw-color-text: #f9fafb;
        --sw-color-text-muted: #9ca3af;
      }
    }

    .container {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-space-2);
      padding: var(--sw-space-2) var(--sw-space-3);
      border-radius: var(--sw-border-radius);
      color: var(--sw-color-text);
    }

    .status-indicator {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .status-indicator.idle {
      background-color: var(--sw-color-text-muted);
    }

    .status-indicator.connecting,
    .status-indicator.ringing {
      background-color: var(--sw-color-warning);
      animation: pulse 1.5s ease-in-out infinite;
    }

    .status-indicator.connected {
      background-color: var(--sw-color-success);
    }

    .status-indicator.disconnecting {
      background-color: var(--sw-color-danger);
      animation: pulse 1s ease-in-out infinite;
    }

    .status-indicator.disconnected {
      background-color: var(--sw-color-danger);
    }

    @keyframes pulse {
      0%,
      100% {
        opacity: 1;
        transform: scale(1);
      }
      50% {
        opacity: 0.5;
        transform: scale(1.1);
      }
    }

    .status-text {
      font-weight: 500;
      white-space: nowrap;
    }

    .status-text.connecting,
    .status-text.ringing {
      color: var(--sw-color-warning);
    }

    .status-text.disconnecting {
      color: var(--sw-color-danger);
    }

    .status-text.connected {
      color: var(--sw-color-success);
    }

    .status-text.disconnected {
      color: var(--sw-color-danger);
    }

    .duration {
      font-variant-numeric: tabular-nums;
      color: var(--sw-color-text-muted);
      font-size: var(--sw-font-size-sm);
    }

    /* Animated dots for transient states */
    .loading-dots::after {
      content: '';
      animation: dots 1.5s steps(4, end) infinite;
    }

    @keyframes dots {
      0%,
      20% {
        content: '';
      }
      40% {
        content: '.';
      }
      60% {
        content: '..';
      }
      80%,
      100% {
        content: '...';
      }
    }
  `;

  /**
   * Call object with status$ observable
   */
  @property({ attribute: false })
  call: CallStatusCall | null = null;

  /**
   * Call from context (if nested in sw-call-media)
   */
  @consume({ context: callContext, subscribe: true })
  @state()
  private contextCall?: CallStatusCall;

  /**
   * Current call status
   */
  @state()
  private status: CallStatus = 'idle';

  /**
   * Call start time for duration calculation
   */
  @state()
  private callStartTime: number | null = null;

  /**
   * Formatted duration string
   */
  @state()
  private duration: string = '0:00';

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = [];

  /**
   * Duration timer interval
   */
  private durationInterval: number | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.subscribeToCall();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.cleanup();
  }

  updated(changedProperties: Map<string, unknown>) {
    if (changedProperties.has('call') || changedProperties.has('contextCall')) {
      this.cleanup();
      this.subscribeToCall();
    }
  }

  private get activeCall(): CallStatusCall | null {
    return this.call || this.contextCall || null;
  }

  private subscribeToCall() {
    const call = this.activeCall;
    if (!call?.status$) return;

    const statusSub = call.status$.subscribe((status) => {
      const prevStatus = this.status;
      this.status = status;

      // Start duration timer when connected
      if (status === 'connected' && prevStatus !== 'connected') {
        this.startDurationTimer();
      } else if (status !== 'connected') {
        this.stopDurationTimer();
      }
    });

    this.subscriptions.push(statusSub);
  }

  private startDurationTimer() {
    this.callStartTime = Date.now();
    this.duration = '0:00';

    this.durationInterval = window.setInterval(() => {
      if (this.callStartTime) {
        const elapsed = Math.floor((Date.now() - this.callStartTime) / 1000);
        this.duration = this.formatDuration(elapsed);
      }
    }, 1000);
  }

  private stopDurationTimer() {
    if (this.durationInterval) {
      clearInterval(this.durationInterval);
      this.durationInterval = null;
    }
    this.callStartTime = null;
    this.duration = '0:00';
  }

  private formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  private cleanup() {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subscriptions = [];
    this.stopDurationTimer();
  }

  private getStatusText(): string {
    switch (this.status) {
      case 'idle':
        return 'Idle';
      case 'connecting':
        return 'Connecting...';
      case 'ringing':
        return 'Ringing...';
      case 'connected':
        return 'Connected';
      case 'disconnecting':
        return 'Disconnecting...';
      case 'disconnected':
        return 'Disconnected';
      default:
        return 'Unknown';
    }
  }

  render() {
    const statusText = this.getStatusText();
    const showDuration = this.status === 'connected';

    return html`
      <div class="container" part="container">
        <span class="status-indicator ${this.status}" aria-hidden="true"></span>
        <span
          class="status-text ${this.status}"
          part="status-text"
          role="status"
          aria-live="polite"
        >
          ${statusText}
        </span>
        ${showDuration
          ? html`<span class="duration" part="duration">${this.duration}</span>`
          : null}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-call-status': CallStatusComponent;
  }
}
