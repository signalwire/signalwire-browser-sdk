/**
 * @signalwire-typescript/ui
 * UI Components Library built with Lit
 */

// Export components
export { ExampleButton } from './components/example-button.js';
export { CallMedia } from './components/call-media.js';
export { Participants } from './components/participants.js';
export { SelfMedia } from './components/self-media.js';
export { AudioLevel } from './components/audio-level.js';
export { DeviceSelector } from './components/device-selector.js';
export { CallControls } from './components/call-controls.js';
export { CallStatusComponent } from './components/call-status.js';
export { DialpadComponent } from './components/dialpad.js';
export { ClickToCallComponent } from './components/click-to-call.js';
export { DirectoryComponent } from './components/directory.js';
export { ParticipantControlsComponent } from './components/participant-controls.js';

// Export types (re-exported from core)
export * from './types/index.js';

// Export context
export * from './context/index.js';

// Re-export Lit utilities for convenience
export { html, css, LitElement } from 'lit';
export type { TemplateResult, CSSResult } from 'lit';
