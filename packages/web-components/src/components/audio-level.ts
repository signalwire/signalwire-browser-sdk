/**
 * Audio Level Component
 *
 * Visual audio level indicator that renders real-time audio levels from a MediaStream
 * via Web Audio API. Displays configurable number of bars with color transitions
 * based on audio intensity.
 *
 * @example
 * ```html
 * <sw-audio-level .stream=${mediaStream} bars="5" orientation="vertical"></sw-audio-level>
 * ```
 */

import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

@customElement('sw-audio-level')
export class AudioLevel extends LitElement {
  static styles = css`
    :host {
      /* CSS Custom Properties for theming */
      --sw-color-success: #10b981;
      --sw-color-warning: #f59e0b;
      --sw-color-danger: #ef4444;
      --sw-audio-bar-width: 4px;
      --sw-audio-bar-gap: 2px;
      --sw-audio-bar-radius: 2px;
      --sw-audio-bar-background: rgba(255, 255, 255, 0.2);

      display: inline-flex;
    }

    .container {
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: var(--sw-audio-bar-gap);
    }

    :host([orientation='horizontal']) .container {
      flex-direction: row;
      align-items: center;
    }

    :host([orientation='vertical']) .container,
    .container {
      flex-direction: row;
      align-items: flex-end;
    }

    .bar {
      width: var(--sw-audio-bar-width);
      background: var(--sw-audio-bar-background);
      border-radius: var(--sw-audio-bar-radius);
      transition:
        height 0.05s ease-out,
        width 0.05s ease-out,
        background-color 0.1s ease;
      min-height: 4px;
    }

    :host([orientation='horizontal']) .bar {
      height: var(--sw-audio-bar-width);
      width: 4px;
      min-width: 4px;
      min-height: auto;
    }

    .bar.active {
      /* Color is set dynamically via inline style */
    }

    .bar.level-low {
      background-color: var(--sw-color-success);
    }

    .bar.level-medium {
      background-color: var(--sw-color-warning);
    }

    .bar.level-high {
      background-color: var(--sw-color-danger);
    }
  `;

  /**
   * MediaStream to analyze for audio levels
   */
  @property({ type: Object }) stream?: MediaStream;

  /**
   * Number of bars to display (default: 5)
   */
  @property({ type: Number }) bars = 5;

  /**
   * Orientation of the bars: 'vertical' or 'horizontal'
   */
  @property({ type: String, reflect: true }) orientation: 'vertical' | 'horizontal' = 'vertical';

  /**
   * Maximum height/width of bars in pixels
   */
  @property({ type: Number }) maxSize = 32;

  /**
   * Current audio levels for each bar (0-1)
   */
  @state() private _levels: number[] = [];

  /**
   * Web Audio API context
   */
  private _audioContext?: AudioContext;

  /**
   * Analyser node for frequency data
   */
  private _analyser?: AnalyserNode;

  /**
   * Source node connected to the MediaStream
   */
  private _source?: MediaStreamAudioSourceNode;

  /**
   * Animation frame ID for cleanup
   */
  private _animationFrameId?: number;

  /**
   * Frequency data buffer
   */
  private _dataArray?: Uint8Array<ArrayBuffer>;

  /**
   * Lifecycle: Component connected to DOM
   */
  connectedCallback() {
    super.connectedCallback();
    this._levels = new Array(this.bars).fill(0);
    if (this.stream) {
      this.setupAudioAnalysis();
    }
  }

  /**
   * Lifecycle: React to property changes
   */
  protected updated(changedProperties: Map<string, unknown>): void {
    super.updated(changedProperties);

    if (changedProperties.has('stream')) {
      this.cleanupAudioAnalysis();
      if (this.stream) {
        this.setupAudioAnalysis();
      }
    }

    if (changedProperties.has('bars')) {
      this._levels = new Array(this.bars).fill(0);
    }
  }

  /**
   * Lifecycle: Component disconnected from DOM
   */
  disconnectedCallback() {
    super.disconnectedCallback();
    this.cleanupAudioAnalysis();
  }

  /**
   * Public method to release all audio resources immediately
   * Call this before stopping the MediaStream tracks to ensure proper cleanup
   */
  public releaseResources(): void {
    this.cleanupAudioAnalysis();
    this.stream = undefined;
  }

  /**
   * Setup Web Audio API for audio level analysis
   */
  private setupAudioAnalysis(): void {
    if (!this.stream) return;

    // Check if stream has audio tracks
    const audioTracks = this.stream.getAudioTracks();
    if (audioTracks.length === 0) {
      console.warn('sw-audio-level: MediaStream has no audio tracks');
      return;
    }

    try {
      // Create AudioContext
      this._audioContext = new AudioContext();

      // Create analyser node
      this._analyser = this._audioContext.createAnalyser();
      this._analyser.fftSize = 256;
      this._analyser.smoothingTimeConstant = 0.8;

      // Create source from MediaStream
      this._source = this._audioContext.createMediaStreamSource(this.stream);
      this._source.connect(this._analyser);

      // Create data array for frequency data
      const bufferLength = this._analyser.frequencyBinCount;
      this._dataArray = new Uint8Array(bufferLength);

      // Start animation loop
      this.startAnimationLoop();
    } catch (error) {
      console.error('sw-audio-level: Failed to setup audio analysis:', error);
    }
  }

  /**
   * Cleanup Web Audio API resources
   */
  private cleanupAudioAnalysis(): void {
    // Cancel animation frame
    if (this._animationFrameId !== undefined) {
      cancelAnimationFrame(this._animationFrameId);
      this._animationFrameId = undefined;
    }

    // Disconnect source
    if (this._source) {
      this._source.disconnect();
      this._source = undefined;
    }

    // Disconnect analyser (not strictly necessary but good practice)
    if (this._analyser) {
      this._analyser.disconnect();
      this._analyser = undefined;
    }

    // Close AudioContext
    if (this._audioContext && this._audioContext.state !== 'closed') {
      this._audioContext.close().catch(console.error);
      this._audioContext = undefined;
    }

    // Clear data array
    this._dataArray = undefined;

    // Reset levels
    this._levels = new Array(this.bars).fill(0);
  }

  /**
   * Start the animation loop for updating levels
   */
  private startAnimationLoop(): void {
    const updateLevels = () => {
      const analyser = this._analyser;
      const dataArray = this._dataArray;
      if (!analyser || !dataArray) {
        return;
      }

      // Get frequency data
      analyser.getByteFrequencyData(dataArray);

      // Calculate levels for each bar by sampling frequency ranges
      const levels: number[] = [];
      const binCount = dataArray.length;
      const binsPerBar = Math.floor(binCount / this.bars);

      for (let i = 0; i < this.bars; i++) {
        const startBin = i * binsPerBar;
        const endBin = Math.min(startBin + binsPerBar, binCount);

        // Average the frequency values for this bar's range
        let sum = 0;
        for (let j = startBin; j < endBin; j++) {
          sum += dataArray[j] ?? 0;
        }
        const average = sum / (endBin - startBin);

        // Normalize to 0-1 range
        levels.push(average / 255);
      }

      this._levels = levels;
      this.requestUpdate();

      // Schedule next frame
      this._animationFrameId = requestAnimationFrame(updateLevels);
    };

    this._animationFrameId = requestAnimationFrame(updateLevels);
  }

  /**
   * Get the color class based on level
   */
  private getLevelClass(level: number): string {
    if (level > 0.7) return 'level-high';
    if (level > 0.4) return 'level-medium';
    if (level > 0.05) return 'level-low';
    return '';
  }

  /**
   * Get the active class if level is above threshold
   */
  private isActive(level: number): boolean {
    return level > 0.05;
  }

  /**
   * Render the component
   */
  render() {
    // Ensure we have the right number of levels
    const levels = this._levels.length === this.bars ? this._levels : new Array(this.bars).fill(0);

    return html`
      <div class="container" part="container">
        ${levels.map((level, index) => {
          const isActive = this.isActive(level);
          const levelClass = this.getLevelClass(level);
          const size = Math.max(4, level * this.maxSize);

          const style =
            this.orientation === 'horizontal' ? `width: ${size}px;` : `height: ${size}px;`;

          return html`
            <div
              class="bar ${isActive ? 'active' : ''} ${levelClass}"
              part="bar ${isActive ? 'bar-active' : ''}"
              style="${style}"
              data-bar-index="${index}"
            ></div>
          `;
        })}
      </div>
    `;
  }
}

/**
 * Declare global type for TypeScript
 */
declare global {
  interface HTMLElementTagNameMap {
    'sw-audio-level': AudioLevel;
  }
}
