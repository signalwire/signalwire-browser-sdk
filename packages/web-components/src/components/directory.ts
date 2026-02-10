/**
 * Directory Component
 *
 * A searchable list of addresses from the directory service.
 * Supports filtering, selection, and pagination.
 *
 * @example
 * ```html
 * <sw-directory .directory=${directory}></sw-directory>
 * ```
 */

import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { Subscription } from 'rxjs';
import type { Observable } from 'rxjs';

/**
 * Address type from SDK
 */
export interface Address {
  id: string;
  name: string;
  displayName?: string;
  type?: 'room' | 'person';
  channels?: {
    audio?: boolean;
    video?: boolean;
    messaging?: boolean;
  };
}

/**
 * Directory interface for component
 */
export interface DirectoryService {
  addresses$: Observable<Address[]>;
  loading$?: Observable<boolean>;
  hasMore$?: Observable<boolean>;
  loadMore?(): Promise<void>;
}

@customElement('sw-directory')
export class DirectoryComponent extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-primary: #044cf6;
      --sw-color-primary-hover: #0339c4;
      --sw-color-success: #10b981;
      --sw-color-text: #1f2937;
      --sw-color-text-muted: #6b7280;
      --sw-color-background: #ffffff;
      --sw-color-background-hover: #f3f4f6;
      --sw-color-background-active: #e5e7eb;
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
      background: var(--sw-color-background);
      border: 1px solid var(--sw-color-border);
      border-radius: var(--sw-border-radius);
      overflow: hidden;
    }

    .search {
      display: flex;
      align-items: center;
      gap: var(--sw-space-2);
      padding: var(--sw-space-3);
      border-bottom: 1px solid var(--sw-color-border);
    }

    .search-input {
      flex: 1;
      padding: var(--sw-space-2) var(--sw-space-3);
      border: 1px solid var(--sw-color-border);
      border-radius: var(--sw-border-radius);
      background: var(--sw-color-background);
      color: var(--sw-color-text);
      font-family: var(--sw-font-family);
      font-size: var(--sw-font-size-base);
      outline: none;
      transition: border-color 0.15s ease;
    }

    .search-input:focus {
      border-color: var(--sw-color-primary);
    }

    .search-input::placeholder {
      color: var(--sw-color-text-muted);
    }

    .list {
      display: flex;
      flex-direction: column;
      max-height: 400px;
      overflow-y: auto;
    }

    .item {
      display: flex;
      align-items: center;
      gap: var(--sw-space-3);
      padding: var(--sw-space-3) var(--sw-space-4);
      border-bottom: 1px solid var(--sw-color-border);
      cursor: pointer;
      transition: background-color 0.15s ease;
    }

    .item:last-child {
      border-bottom: none;
    }

    .item:hover {
      background: var(--sw-color-background-hover);
    }

    .item:active {
      background: var(--sw-color-background-active);
    }

    .item.selected {
      background: var(--sw-color-primary);
      color: white;
    }

    .item.selected .item-type,
    .item.selected .item-channels {
      color: rgba(255, 255, 255, 0.8);
    }

    .item-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--sw-color-background-hover);
      color: var(--sw-color-text-muted);
      flex-shrink: 0;
    }

    .item.selected .item-icon {
      background: rgba(255, 255, 255, 0.2);
      color: white;
    }

    .item-icon svg {
      width: 20px;
      height: 20px;
    }

    .item-content {
      flex: 1;
      min-width: 0;
    }

    .item-name {
      font-size: var(--sw-font-size-base);
      font-weight: 500;
      color: inherit;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-type {
      font-size: var(--sw-font-size-sm);
      color: var(--sw-color-text-muted);
      text-transform: capitalize;
    }

    .item-channels {
      display: flex;
      gap: var(--sw-space-1);
      color: var(--sw-color-text-muted);
    }

    .item-channels svg {
      width: 16px;
      height: 16px;
    }

    .item-channels .active {
      color: var(--sw-color-success);
    }

    .loading,
    .empty {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--sw-space-4);
      color: var(--sw-color-text-muted);
      font-size: var(--sw-font-size-base);
    }

    .scroll-sentinel {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--sw-space-3);
      min-height: 1px;
    }

    .scroll-loading {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--sw-space-2);
      padding: var(--sw-space-3);
      color: var(--sw-color-text-muted);
      font-size: var(--sw-font-size-sm);
    }

    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid var(--sw-color-border);
      border-top-color: var(--sw-color-primary);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    .dial-button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      background: var(--sw-color-success);
      border: none;
      border-radius: 50%;
      color: white;
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color 0.15s ease;
    }

    .dial-button:hover {
      background: #0ea472;
    }

    .dial-button svg {
      width: 18px;
      height: 18px;
    }
  `;

  /**
   * Directory service with addresses$ observable
   */
  @property({ type: Object })
  directory: DirectoryService | null = null;

  /**
   * Currently selected address
   */
  @state()
  private selectedAddress: Address | null = null;

  /**
   * Search filter query
   */
  @state()
  private searchQuery: string = '';

  /**
   * List of addresses from directory
   */
  @state()
  private addresses: Address[] = [];

  /**
   * Loading state
   */
  @state()
  private loading: boolean = false;

  /**
   * Has more addresses to load
   */
  @state()
  private hasMore: boolean = false;

  /**
   * RxJS subscriptions for cleanup
   */
  private subscriptions: Subscription[] = [];

  /**
   * Debounce timer for search
   */
  private searchDebounceTimer: number | null = null;

  /**
   * IntersectionObserver for infinite scroll
   */
  private intersectionObserver: IntersectionObserver | null = null;

  /**
   * Flag to track if we're auto-loading for search
   */
  @state()
  private isAutoLoadingForSearch: boolean = false;

  connectedCallback() {
    super.connectedCallback();
    this.subscribeToDirectory();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.cleanup();
  }

  private subscribeToDirectory() {
    if (!this.directory) return;

    // Subscribe to addresses
    if (this.directory.addresses$) {
      const addressesSub = this.directory.addresses$.subscribe((addresses) => {
        this.addresses = addresses;
      });
      this.subscriptions.push(addressesSub);
    }

    // Subscribe to loading state
    if (this.directory.loading$) {
      const loadingSub = this.directory.loading$.subscribe((loading) => {
        this.loading = loading;
      });
      this.subscriptions.push(loadingSub);
    }

    // Subscribe to hasMore
    if (this.directory.hasMore$) {
      const hasMoreSub = this.directory.hasMore$.subscribe((hasMore) => {
        this.hasMore = hasMore;
      });
      this.subscriptions.push(hasMoreSub);
    }

    // Load initial data
    if (this.directory.loadMore) {
      this.directory.loadMore();
    }
  }

  private cleanup() {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subscriptions = [];
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }
    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
      this.intersectionObserver = null;
    }
  }

  protected firstUpdated() {
    this.setupInfiniteScroll();
  }

  private setupInfiniteScroll() {
    const sentinel = this.shadowRoot?.querySelector('.scroll-sentinel');
    if (!sentinel) return;

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && this.hasMore && !this.loading) {
          this.handleLoadMore();
        }
      },
      {
        root: this.shadowRoot?.querySelector('.list'),
        rootMargin: '100px',
        threshold: 0
      }
    );

    this.intersectionObserver.observe(sentinel);
  }

  protected updated(changedProperties: Map<string, unknown>) {
    super.updated(changedProperties);

    // Handle directory property changes
    if (changedProperties.has('directory')) {
      this.cleanup();
      this.subscribeToDirectory();
    }

    // Re-setup infinite scroll if needed
    if (!this.intersectionObserver) {
      this.setupInfiniteScroll();
    }

    // Auto-load more when searching and no results found but more available
    // Also check when loading state changes so we can trigger subsequent loads
    if (
      changedProperties.has('addresses') ||
      changedProperties.has('searchQuery') ||
      changedProperties.has('loading')
    ) {
      this.checkAutoLoadForSearch();
    }
  }

  private async checkAutoLoadForSearch() {
    // If we have a search query, no filtered results, but more to load, keep loading
    // Note: !this.loading prevents concurrent loads, isAutoLoadingForSearch is for UI state only
    if (
      this.searchQuery.trim() &&
      this.filteredAddresses.length === 0 &&
      this.hasMore &&
      !this.loading
    ) {
      this.isAutoLoadingForSearch = true;
      await this.handleLoadMore();
      // The updated() will be called again when addresses/loading change, continuing the loop
    } else if (this.filteredAddresses.length > 0 || !this.hasMore) {
      this.isAutoLoadingForSearch = false;
    }
  }

  private get filteredAddresses(): Address[] {
    if (!this.searchQuery.trim()) {
      return this.addresses;
    }
    const query = this.searchQuery.toLowerCase();
    return this.addresses.filter(
      (addr) =>
        addr.name.toLowerCase().includes(query) ||
        (addr.displayName && addr.displayName.toLowerCase().includes(query))
    );
  }

  private handleSearchInput(e: Event) {
    const input = e.target as HTMLInputElement;

    // Debounce search
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }

    this.searchDebounceTimer = window.setTimeout(() => {
      this.searchQuery = input.value;
    }, 200);
  }

  private handleItemClick(address: Address) {
    this.selectedAddress = address;

    this.dispatchEvent(
      new CustomEvent('sw-address-select', {
        detail: { address },
        bubbles: true,
        composed: true
      })
    );
  }

  private handleItemDoubleClick(address: Address) {
    this.handleDial(address);
  }

  private handleDial(address: Address) {
    this.dispatchEvent(
      new CustomEvent('sw-dial', {
        detail: { address },
        bubbles: true,
        composed: true
      })
    );
  }

  private async handleLoadMore() {
    if (this.directory?.loadMore) {
      await this.directory.loadMore();
    }
  }

  private renderAddressIcon(address: Address) {
    if (address.type === 'room') {
      return html`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <path
            d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z"
          />
        </svg>
      `;
    }
    return html`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
        <path
          d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"
        />
      </svg>
    `;
  }

  private renderChannelIcons(address: Address) {
    const channels = address.channels || {};
    return html`
      <div class="item-channels">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          class="${channels.audio ? 'active' : ''}"
          title="Audio"
        >
          <path
            d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"
          />
        </svg>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          class="${channels.video ? 'active' : ''}"
          title="Video"
        >
          <path
            d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"
          />
        </svg>
      </div>
    `;
  }

  private renderLoadingIndicator() {
    return html`
      <div class="scroll-loading">
        <div class="spinner"></div>
        <span>${this.isAutoLoadingForSearch ? 'Searching...' : 'Loading more...'}</span>
      </div>
    `;
  }

  render() {
    const showInitialLoading = this.loading && this.addresses.length === 0;
    const showEmptyState = !this.loading && this.filteredAddresses.length === 0 && !this.hasMore;
    const showSearchingState = this.isAutoLoadingForSearch && this.filteredAddresses.length === 0;

    return html`
      <div class="container" part="container">
        <div class="search" part="search">
          <input
            type="text"
            class="search-input"
            placeholder="Search addresses..."
            @input=${this.handleSearchInput}
            aria-label="Search addresses"
          />
        </div>

        <div class="list" part="list" role="listbox">
          ${showInitialLoading
            ? html`<div class="loading">Loading...</div>`
            : showSearchingState
              ? this.renderLoadingIndicator()
              : showEmptyState
                ? html`<div class="empty">No addresses found</div>`
                : html`
                    ${this.filteredAddresses.map(
                      (address) => html`
                        <div
                          class="item ${this.selectedAddress?.id === address.id ? 'selected' : ''}"
                          part="item ${this.selectedAddress?.id === address.id
                            ? 'item-selected'
                            : ''}"
                          role="option"
                          aria-selected="${this.selectedAddress?.id === address.id}"
                          @click=${() => this.handleItemClick(address)}
                          @dblclick=${() => this.handleItemDoubleClick(address)}
                        >
                          <div class="item-icon">${this.renderAddressIcon(address)}</div>
                          <div class="item-content">
                            <div class="item-name" part="item-name">
                              ${address.displayName || address.name}
                            </div>
                            <div class="item-type" part="item-type">
                              ${address.type || 'address'}
                            </div>
                          </div>
                          ${this.renderChannelIcons(address)}
                          <button
                            class="dial-button"
                            @click=${(e: Event) => {
                              e.stopPropagation();
                              this.handleDial(address);
                            }}
                            aria-label="Call ${address.displayName || address.name}"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path
                                d="M6.62 10.79c1.44 2.83 3.76 5.15 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
                              />
                            </svg>
                          </button>
                        </div>
                      `
                    )}
                    <!-- Scroll sentinel for infinite scroll -->
                    <div class="scroll-sentinel">
                      ${this.loading && !this.isAutoLoadingForSearch
                        ? this.renderLoadingIndicator()
                        : null}
                    </div>
                  `}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-directory': DirectoryComponent;
  }
}
