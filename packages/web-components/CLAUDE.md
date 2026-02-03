# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Package Overview

This is `@signalwire/web-components` - a Lit-based UI component library for SignalWire WebRTC communication. It provides 12 customizable web components that integrate with the main `@signalwire/signalwire-js` SDK via RxJS observables and Lit context.

## Commands

```bash
# Development
npm run dev              # Vite dev server
npm run dev:test         # Dev server on port 3000 (for e2e tests)

# Building
npm run build            # tsc declarations + vite library build

# Testing
npm run test             # Vitest unit tests
npm run test:watch       # Vitest watch mode
npm run test:e2e         # Playwright e2e tests (requires dev:test running)
npm run test:coverage    # Coverage report (80% threshold)

# Single test file
npx vitest src/components/call-controls.test.ts
npx playwright test tests/e2e/call-media.spec.ts

# Code quality
npm run lint             # ESLint
npm run type-check       # TypeScript check
```

## Architecture

### Component Structure

All components extend `LitElement` and follow this pattern:

```
src/
├── components/           # 12 Web components
│   ├── call-media.ts           # Root container, remote video, context PROVIDER
│   ├── self-media.ts           # Local video overlay (context consumer)
│   ├── participants.ts         # Remote participant overlays
│   ├── call-controls.ts        # Mute/hangup button bar
│   ├── call-status.ts          # Status text + duration timer
│   ├── device-selector.ts      # Audio/video device dropdowns with preview
│   ├── audio-level.ts          # Real-time audio visualization
│   ├── dialpad.ts              # DTMF keypad
│   ├── click-to-call.ts        # Single-button call initiator
│   ├── directory.ts            # Searchable contact list
│   └── participant-controls.ts # Per-participant mute/volume
├── context/
│   └── call-context.ts         # Lit context definition for Call sharing
├── types/
│   └── index.ts                # Local TypeScript interfaces
└── utils/
    ├── video.ts                # Video element helpers
    └── debounce.ts             # Debounce utility
```

### Context System

`sw-call-media` is the context PROVIDER - it must wrap all other components:

```html
<sw-call-media .call=${callObject}>
  <sw-self-media></sw-self-media>
  <sw-call-controls></sw-call-controls>
</sw-call-media>
```

Child components consume context via `@consume()` decorator:

```typescript
@consume({ context: callContext, subscribe: true })
@property({ attribute: false })
private _call?: Call;
```

### Observable Integration

Components subscribe to RxJS observables from the main SDK:

```typescript
private subscriptions: Subscription[] = [];

connectedCallback() {
  super.connectedCallback();
  this.subscriptions.push(
    this._call?.remoteStream$.subscribe(stream => {
      // Update component state
      this.requestUpdate();
    })
  );
}

disconnectedCallback() {
  super.disconnectedCallback();
  this.subscriptions.forEach(sub => sub.unsubscribe());
  this.subscriptions = [];
}
```

### Key Interfaces

```typescript
// Expected Call interface from main SDK
interface Call {
  self?: { id: string };
  remoteStream$: Observable<MediaStream | null>;
  localStream$: Observable<MediaStream | null>;
  layoutLayers$: Observable<LayoutLayer[]>;
  status$: Observable<CallStatus>;
}

// Layout positioning (percentage-based)
interface LayoutLayer {
  member_id?: string;
  x: number;      // 0-100
  y: number;      // 0-100
  width: number;  // 0-100
  height: number; // 0-100
}
```

## Component Conventions

### Custom Events

All events bubble and cross shadow DOM:

```typescript
this.dispatchEvent(new CustomEvent('sw-mute-audio', {
  detail: { muted: true },
  bubbles: true,
  composed: true
}));
```

Event prefixes: `sw-mute-audio`, `sw-hangup`, `sw-device-change`, `sw-digit-press`

### CSS Parts

Components expose internal elements for external styling:

```css
sw-call-controls::part(button) { background: red; }
sw-call-controls::part(button-active) { background: green; }
```

### CSS Custom Properties

```css
--sw-color-primary: #044cf6;
--sw-color-success: #10b981;
--sw-color-danger: #ef4444;
--sw-button-size: 48px;
--sw-border-radius: 8px;
```

## Testing

### Unit Tests (Vitest)

- Environment: happy-dom
- Location: `src/**/*.test.ts` or `tests/unit/**/*.test.ts`
- Mock fixtures: `tests/fixtures/mock-call.ts`

```typescript
import { createMockCall, createMockMediaStream } from '../tests/fixtures/mock-call';

const mockCall = createMockCall();
mockCall.remoteStream$.next(createMockMediaStream());
```

### E2E Tests (Playwright)

- Location: `tests/e2e/*.spec.ts`
- Test harness: `tests/test-harness.html`
- Fake media enabled for Chromium

```bash
# Run e2e tests
npm run dev:test &  # Start server first
npm run test:e2e
```

## Integration with Main SDK

This package imports types locally (`src/types/`) rather than from `@signalwire/signalwire-js` to avoid TypeScript rootDir issues. Components expect Call objects with RxJS Observable properties matching the interfaces defined in `src/types/index.ts`.
