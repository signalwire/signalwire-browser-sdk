/**
 * Dialpad Component
 *
 * A 12-key telephone keypad (0-9, *, #) for entering phone numbers
 * and sending DTMF tones during active calls.
 *
 * @example
 * ```html
 * <sw-dialpad .call=${call}></sw-dialpad>
 * ```
 */

import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { consume } from '@lit/context';
import type { Observable } from 'rxjs';
import { callContext } from '../context/index.js';

/**
 * Call interface for dialpad component
 */
export interface DialpadCall {
  sendDigits?(dtmf: string): Promise<void>;
  status$?: Observable<string>;
}

/**
 * Key layout for standard telephone keypad
 */
const KEYS = [
  { digit: '1', letters: '' },
  { digit: '2', letters: 'ABC' },
  { digit: '3', letters: 'DEF' },
  { digit: '4', letters: 'GHI' },
  { digit: '5', letters: 'JKL' },
  { digit: '6', letters: 'MNO' },
  { digit: '7', letters: 'PQRS' },
  { digit: '8', letters: 'TUV' },
  { digit: '9', letters: 'WXYZ' },
  { digit: '*', letters: '' },
  { digit: '0', letters: '+' },
  { digit: '#', letters: '' }
];

@customElement('sw-dialpad')
export class DialpadComponent extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-primary: #044cf6;
      --sw-color-primary-hover: #0339c4;
      --sw-color-primary-active: #022b92;
      --sw-color-success: #10b981;
      --sw-color-danger: #ef4444;
      --sw-color-text: #1f2937;
      --sw-color-text-muted: #6b7280;
      --sw-color-border: #e5e7eb;
      --sw-color-background: #ffffff;
      --sw-color-background-hover: #f3f4f6;
      --sw-color-background-active: #e5e7eb;
      --sw-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --sw-font-size-sm: 12px;
      --sw-font-size-base: 16px;
      --sw-font-size-lg: 24px;
      --sw-font-size-xl: 32px;
      --sw-space-1: 4px;
      --sw-space-2: 8px;
      --sw-space-3: 12px;
      --sw-space-4: 16px;
      --sw-border-radius: 8px;
      --sw-border-radius-full: 9999px;

      display: block;
      font-family: var(--sw-font-family);
    }

    /* Dark mode support */
    :host([data-theme='dark']) {
      --sw-color-text: #f9fafb;
      --sw-color-text-muted: #9ca3af;
      --sw-color-border: #374151;
      --sw-color-background: #1f2937;
      --sw-color-background-hover: #374151;
      --sw-color-background-active: #4b5563;
    }

    @media (prefers-color-scheme: dark) {
      :host(:not([data-theme='light'])) {
        --sw-color-text: #f9fafb;
        --sw-color-text-muted: #9ca3af;
        --sw-color-border: #374151;
        --sw-color-background: #1f2937;
        --sw-color-background-hover: #374151;
        --sw-color-background-active: #4b5563;
      }
    }

    .container {
      display: flex;
      flex-direction: column;
      gap: var(--sw-space-3);
      padding: var(--sw-space-4);
      max-width: 280px;
      background: var(--sw-color-background);
      border-radius: var(--sw-border-radius);
    }

    .display {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--sw-space-3) var(--sw-space-4);
      background: var(--sw-color-background-hover);
      border-radius: var(--sw-border-radius);
      min-height: 48px;
    }

    .display-input {
      flex: 1;
      font-size: var(--sw-font-size-xl);
      font-weight: 500;
      font-family: var(--sw-font-family);
      color: var(--sw-color-text);
      background: transparent;
      border: none;
      outline: none;
      letter-spacing: 2px;
      text-align: center;
    }

    .display-input::placeholder {
      color: var(--sw-color-text-muted);
      font-size: var(--sw-font-size-base);
      letter-spacing: normal;
    }

    .backspace-button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      background: transparent;
      border: none;
      border-radius: var(--sw-border-radius);
      cursor: pointer;
      color: var(--sw-color-text-muted);
      transition:
        background-color 0.15s ease,
        color 0.15s ease;
    }

    .backspace-button:hover {
      background: var(--sw-color-background-active);
      color: var(--sw-color-text);
    }

    .backspace-button:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    .keypad {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--sw-space-2);
    }

    .key {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 72px;
      height: 72px;
      background: var(--sw-color-background);
      border: 1px solid var(--sw-color-border);
      border-radius: var(--sw-border-radius-full);
      cursor: pointer;
      transition:
        background-color 0.1s ease,
        transform 0.1s ease;
      user-select: none;
      -webkit-user-select: none;
      -webkit-tap-highlight-color: transparent;
    }

    .key:hover {
      background: var(--sw-color-background-hover);
    }

    .key:active,
    .key.pressed {
      background: var(--sw-color-background-active);
      transform: scale(0.95);
    }

    .key-digit {
      font-size: var(--sw-font-size-lg);
      font-weight: 500;
      color: var(--sw-color-text);
      line-height: 1;
    }

    .key-letters {
      font-size: var(--sw-font-size-sm);
      color: var(--sw-color-text-muted);
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-top: 2px;
      min-height: 14px;
    }

    .call-button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 56px;
      background: var(--sw-color-success);
      border: none;
      border-radius: var(--sw-border-radius);
      cursor: pointer;
      color: white;
      font-size: var(--sw-font-size-base);
      font-weight: 600;
      font-family: var(--sw-font-family);
      transition: background-color 0.15s ease;
      gap: var(--sw-space-2);
    }

    .call-button:hover {
      background: #0ea472;
    }

    .call-button:active {
      background: #0d9668;
    }

    .call-button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .call-button svg {
      width: 20px;
      height: 20px;
    }
  `;

  /**
   * Call object with sendDigits method
   */
  @property({ attribute: false })
  call: DialpadCall | null = null;

  /**
   * Call from context (if nested in sw-call-media)
   */
  @consume({ context: callContext, subscribe: true })
  @state()
  private contextCall?: DialpadCall;

  /**
   * Current digits entered
   */
  @state()
  private digits: string = '';

  /**
   * Currently pressed key (for visual feedback)
   */
  @state()
  private pressedKey: string | null = null;

  /**
   * Whether to show the call button
   */
  @property({ type: Boolean, attribute: 'show-call-button' })
  showCallButton: boolean = false;

  /**
   * Placeholder text for display input
   */
  @property({ type: String })
  placeholder: string = 'Enter number';

  private get activeCall(): DialpadCall | null {
    return this.call || this.contextCall || null;
  }

  private handleKeyPress(digit: string) {
    this.digits += digit;
    this.pressedKey = digit;

    // Send DTMF if call is active
    if (this.activeCall?.sendDigits) {
      this.activeCall.sendDigits(digit).catch((err) => {
        console.error('Failed to send DTMF:', err);
      });
    }

    // Dispatch event
    this.dispatchEvent(
      new CustomEvent('sw-digit-press', {
        detail: { digit, digits: this.digits },
        bubbles: true,
        composed: true
      })
    );

    // Reset pressed state after animation
    setTimeout(() => {
      this.pressedKey = null;
    }, 100);
  }

  private handleBackspace() {
    if (this.digits.length > 0) {
      this.digits = this.digits.slice(0, -1);
      this.dispatchEvent(
        new CustomEvent('sw-backspace', {
          detail: { digits: this.digits },
          bubbles: true,
          composed: true
        })
      );
    }
  }

  private handleCall() {
    if (this.digits.length > 0) {
      this.dispatchEvent(
        new CustomEvent('sw-dial', {
          detail: { digits: this.digits },
          bubbles: true,
          composed: true
        })
      );
    }
  }

  private handleInputChange(e: Event) {
    const input = e.target as HTMLInputElement;
    // Only allow valid DTMF characters
    this.digits = input.value.replace(/[^0-9*#]/g, '');
  }

  private handleKeyDown(e: KeyboardEvent) {
    const key = e.key;
    // Handle keyboard input for digits
    if (/^[0-9*#]$/.test(key)) {
      this.handleKeyPress(key);
    } else if (key === 'Backspace') {
      this.handleBackspace();
    } else if (key === 'Enter' && this.showCallButton) {
      this.handleCall();
    }
  }

  render() {
    return html`
      <div class="container" part="container">
        <div class="display" part="display">
          <input
            type="tel"
            class="display-input"
            .value=${this.digits}
            placeholder=${this.placeholder}
            @input=${this.handleInputChange}
            @keydown=${this.handleKeyDown}
            aria-label="Phone number input"
          />
          <button
            class="backspace-button"
            @click=${this.handleBackspace}
            ?disabled=${this.digits.length === 0}
            aria-label="Delete last digit"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"></path>
              <line x1="18" y1="9" x2="12" y2="15"></line>
              <line x1="12" y1="9" x2="18" y2="15"></line>
            </svg>
          </button>
        </div>

        <div class="keypad" part="keypad" role="group" aria-label="Telephone keypad">
          ${KEYS.map(
            (key) => html`
              <button
                class="key ${this.pressedKey === key.digit ? 'pressed' : ''}"
                part="key ${this.pressedKey === key.digit ? 'key-pressed' : ''}"
                @click=${() => this.handleKeyPress(key.digit)}
                aria-label="${key.digit}${key.letters ? `, ${key.letters}` : ''}"
              >
                <span class="key-digit">${key.digit}</span>
                <span class="key-letters">${key.letters}</span>
              </button>
            `
          )}
        </div>

        ${this.showCallButton
          ? html`
              <button
                class="call-button"
                part="call-button"
                @click=${this.handleCall}
                ?disabled=${this.digits.length === 0}
                aria-label="Call ${this.digits}"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                  <path
                    d="M6.62 10.79c1.44 2.83 3.76 5.15 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
                  />
                </svg>
                Call
              </button>
            `
          : null}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-dialpad': DialpadComponent;
  }
}
