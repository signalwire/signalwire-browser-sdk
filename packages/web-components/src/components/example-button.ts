import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';

/**
 * An example button component built with Lit
 *
 * @slot - Default slot for button content
 * @csspart button - The button element
 */
@customElement('sw-example-button')
export class ExampleButton extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
    }

    button {
      padding: 0.5rem 1rem;
      font-size: 1rem;
      border: none;
      border-radius: 4px;
      background-color: #0066cc;
      color: white;
      cursor: pointer;
      transition: background-color 0.2s;
    }

    button:hover {
      background-color: #0052a3;
    }

    button:active {
      background-color: #003d7a;
    }

    button:disabled {
      background-color: #cccccc;
      cursor: not-allowed;
    }
  `;

  @property({ type: Boolean })
  disabled = false;

  @property({ type: String })
  variant: 'primary' | 'secondary' = 'primary';

  private _handleClick(e: MouseEvent) {
    if (this.disabled) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    this.dispatchEvent(
      new CustomEvent('sw-click', {
        detail: { originalEvent: e },
        bubbles: true,
        composed: true,
      })
    );
  }

  render() {
    return html`
      <button
        part="button"
        ?disabled=${this.disabled}
        @click=${this._handleClick}
      >
        <slot></slot>
      </button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-example-button': ExampleButton;
  }
}
