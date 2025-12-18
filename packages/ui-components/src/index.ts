/**
 * @signalwire-typescript/ui
 * UI Components Library built with Lit
 */

// Export components
export { ExampleButton } from './components/example-button.js';
export { CallMedia } from './components/call-media.js';
export { Participants } from './components/participants.js';
export { SelfMedia } from './components/self-media.js';

// Export types (re-exported from core)
export * from './types/index.js';

// Export context
export * from './context/index.js';

// Re-export Lit utilities for convenience
export { html, css, LitElement } from 'lit';
export type { TemplateResult, CSSResult } from 'lit';
