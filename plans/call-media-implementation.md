# Implementation Plan: call-media Web Component

## Overview

Convert the imperative `buildVideoElement.ts` function (~290 lines) from signalwire-js into a declarative Lit Web Component that integrates with RxJS observables from the signalwire-typescript project.

## Architectural Decisions

1. **Composable Components**: Multiple components work together for video + overlay functionality
2. **Context Sharing**: Parent `<call-media>` provides call object via context API to child components
3. **Declarative Overlays**: Child components (`<participants>`, `<self-media>`) render overlays
4. **Full Feature Parity**: Implement all features from buildVideoElement.ts

## Implementation Decisions (Approved 2025-12-01)

1. **Type Strategy**: Re-export types from core package (single source of truth)
   - Types imported from `src/core/RPCMessages/interfaces.ts` and `src/core/model/Call.ts`
   - No type duplication, ensures consistency across packages

2. **Testing Approach**: Manual testing initially with test HTML page
   - Create test page with mock Call object using BehaviorSubjects
   - Test all scenarios including null/undefined values
   - Unit tests can be added later if needed

3. **Null Safety**: Skip rendering but continue observing to react to new non-null values
   - Components return `null` from `render()` when required data is missing
   - Subscriptions remain active to react when valid values arrive
   - Example: `self-media` renders nothing if no self layer found, but updates when layout changes

4. **Component Naming**: No prefix - use `<call-media>`, `<participants>`, `<self-media>`
   - Clean, semantic HTML tags
   - Registered via `@customElement` decorator
   - TypeScript types declared in global `HTMLElementTagNameMap`

## Component API

```typescript
<call-media .call=${call}>
  <participants>
    <self-media mirror=${true}></self-media>
  </participants>
</call-media>
```

**Component Hierarchy:**
- `<call-media>`: Root component, renders remote video and provides call context
- `<participants>`: Renders member overlays based on layoutLayers (skips rendering if no call, continues observing)
- `<self-media>`: Renders local video overlay with optional mirror (skips rendering if no self layer, continues observing)

## DOM Structure (Shadow DOM)

```
<call-media>  # shadow root
  └─ .mcu-content (relative wrapper, flex center)
      └─ .padding-wrapper (aspect ratio container, 56.25% default)
          ├─ .mcu-wrapper (absolute positioned video container)
          │   └─ video.mcu-video (remote stream, 100% width/height)
          └─ .mcu-layers (overlay container, absolute positioned)
              └─ <slot></slot>  # Projects <participants> into overlay layer

<participants>  # shadow root
  ├─ .member-overlay-{id} (member overlays, positioned by layoutLayers)
  └─ <slot></slot>  # Projects <self-media> if present

<self-media>  # shadow root
  └─ .local-overlay (local video, positioned by layoutLayers for self)
      └─ video (local stream, object-fit: cover, optional mirror transform)
```

## Implementation Files

### 1. Context Provider: `ui/src/context/call-context.ts` (~50 lines)

```typescript
import { createContext } from '@lit/context'
import type { Call } from '../types/index.js'

export const callContext = createContext<Call | undefined>('call')
```

### 2. Component: `ui/src/components/call-media.ts` (~300-350 lines)

**Responsibilities:**
- Render remote video stream
- Manage ResizeObserver for aspect ratio
- Provide call context to child components
- Render overlay slot for child components

**Properties:**
```typescript
@property({ type: Object }) call?: Call
```

**Internal State:**
```typescript
private _remoteStreamValue: MediaStream | null = null
private subscriptions: Subscription[] = []
private resizeObserver?: ResizeObserver
private videoResizeHandler?: () => void
```

**Context Provider:**
```typescript
@provide({ context: callContext })
private _providedCall?: Call
```

**Lifecycle Methods:**

1. **`connectedCallback()`**
   - Call `super.connectedCallback()`
   - Set `this._providedCall = this.call` to provide context
   - Call `this.setupSubscriptions()`

2. **`setupSubscriptions()`**
   - Subscribe to `call.remoteStream$` only
   - Store subscription in `this.subscriptions` array
   - On emission: update `_remoteStreamValue` and call `this.requestUpdate()`

3. **`disconnectedCallback()`**
   - Unsubscribe from observables
   - Stop ResizeObserver
   - Remove video event listeners
   - Cleanup video element (set srcObject to null)
   - Call `super.disconnectedCallback()`

4. **`firstUpdated()`**
   - Get video element reference
   - Call `waitForVideoReady(video)`
   - Call `setupResizeObserver()`

5. **`render()`**
   - Return template with remote video + overlay slot
   - Slot allows child components to be projected

**Key Methods:**

- `attachRemoteStream(stream)`: Set video.srcObject
- `waitForVideoReady(video)`: Promise that resolves when video has metadata
- `setupResizeObserver()`: Create observer on host element + video resize listener
- `updatePaddingWrapper(width, height)`: Calculate aspect ratio and padding
- `cleanupVideoElement()`: Null out srcObject, remove listeners

### 3. Component: `ui/src/components/participants.ts` (~200-250 lines)

**Responsibilities:**
- Consume call context
- Subscribe to `call.layoutLayers$`
- Render member overlays (excluding self)
- Provide slot for `<self-media>`

**Properties:**
```typescript
// No public properties - consumes context
```

**Context Consumer:**
```typescript
@consume({ context: callContext, subscribe: true })
@property({ attribute: false })
private _call?: Call
```

**Internal State:**
```typescript
private _layoutLayersValue: LayoutLayer[] = []
private _selfId?: string
private subscriptions: Subscription[] = []
```

**Key Methods:**

- `setupSubscriptions()`: Subscribe to `call.layoutLayers$` and extract `call.self.id`
- `renderMemberOverlays()`: Map layoutLayers to member overlay elements (exclude self)
- `renderOverlay(layer)`: Render individual overlay with positioning

### 4. Component: `ui/src/components/self-media.ts` (~150-200 lines)

**Responsibilities:**
- Consume call context
- Subscribe to `call.localStream$` and `call.layoutLayers$`
- Render local video overlay
- Handle mirror transform

**Properties:**
```typescript
@property({ type: Boolean }) mirror = false
```

**Context Consumer:**
```typescript
@consume({ context: callContext, subscribe: true })
@property({ attribute: false })
private _call?: Call
```

**Internal State:**
```typescript
private _localStreamValue: MediaStream | null = null
private _layoutLayersValue: LayoutLayer[] = []
private _selfId?: string
private subscriptions: Subscription[] = []
```

**Key Methods:**

- `setupSubscriptions()`: Subscribe to `call.localStream$`, `call.layoutLayers$`, and extract `call.self.id`
- `getSelfLayer()`: Find the layer matching `_selfId`
- `render()`: Render local video with positioning from self layer

### 5. Context Index: `ui/src/context/index.ts`

```typescript
export * from './call-context.js'
```

### 6. Video Utilities: `ui/src/utils/video.ts` (~100 lines)

```typescript
export function createVideoElement(): HTMLVideoElement {
  const video = document.createElement('video')
  video.muted = true
  video.autoplay = true
  video.playsInline = true

  // Prevent pause (Safari/Firefox pause on PiP, camera switch)
  video.addEventListener('pause', () => {
    video.play().catch((error) => {
      console.error('Video Element Paused', error)
    })
  })

  return video
}

export function waitForVideoReady(element: HTMLVideoElement): Promise<void> {
  return new Promise<void>((resolve) => {
    if (element.readyState >= HTMLMediaElement.HAVE_METADATA) {
      resolve()
      return
    }

    const onCanPlay = () => {
      element.removeEventListener('canplay', onCanPlay)
      element.removeEventListener('resize', onResize)
      resolve()
    }

    const onResize = () => {
      element.removeEventListener('canplay', onCanPlay)
      element.removeEventListener('resize', onResize)
      resolve()
    }

    element.addEventListener('canplay', onCanPlay)
    element.addEventListener('resize', onResize)
  })
}

export function attachMediaStream(
  element: HTMLVideoElement,
  stream: MediaStream | null
): void {
  element.srcObject = stream
}

export function detachMediaStream(element: HTMLVideoElement): void {
  if (element.srcObject) {
    element.srcObject = null
  }
}
```

### 7. Debounce Utility: `ui/src/utils/debounce.ts` (~20 lines)

```typescript
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null
      func(...args)
    }

    if (timeout !== null) {
      clearTimeout(timeout)
    }
    timeout = setTimeout(later, wait)
  }
}
```

### 8. Types: `ui/src/types/index.ts` (~10 lines)

**Decision: Re-export types from core package for single source of truth**

```typescript
// Re-export types from core package
export type {
  LayoutLayer,
  VideoPosition
} from '../../../src/core/RPCMessages/interfaces.js';

export type {
  Call
} from '../../../src/core/model/Call.js';
```

**Note**: This approach ensures type consistency across packages and prevents type drift.

### 9. Utilities Index: `ui/src/utils/index.ts`

```typescript
export * from './video.js'
export * from './debounce.js'
```

### 10. Update Main Export: `ui/src/index.ts`

**Decision: Export pattern for web components (no prefix)**

```typescript
// Export component classes
export { CallMedia } from './components/call-media.js'
export { Participants } from './components/participants.js'
export { SelfMedia } from './components/self-media.js'

// Export types (re-exported from core)
export * from './types/index.js'

// Export context
export * from './context/index.js'

// Note: Components auto-register via @customElement decorator
// Usage: <call-media>, <participants>, <self-media>
```

### 11. Update Package Dependencies: `ui/package.json`

Add RxJS and Lit Context dependencies:
```json
{
  "dependencies": {
    "lit": "^3.2.1",
    "rxjs": "^7.8.2",
    "@lit/context": "^1.1.0"
  }
}
```

## Key Technical Solutions

### 1. Context API for Call Sharing

**call-media.ts (Provider):**
```typescript
import { provide } from '@lit/context'
import { callContext } from '../context/call-context.js'

class CallMedia extends LitElement {
  @property({ type: Object }) call?: Call

  @provide({ context: callContext })
  private _providedCall?: Call

  connectedCallback() {
    super.connectedCallback()
    this._providedCall = this.call
    this.setupSubscriptions()
  }
}
```

**participants.ts / self-media.ts (Consumers):**
```typescript
import { consume } from '@lit/context'
import { callContext } from '../context/call-context.js'

class Participants extends LitElement {
  @consume({ context: callContext, subscribe: true })
  @property({ attribute: false })
  private _call?: Call

  connectedCallback() {
    super.connectedCallback()
    this.setupSubscriptions()
  }

  private setupSubscriptions(): void {
    // Decision: Continue observing even if _call is undefined initially
    // This allows component to react when call becomes available
    if (!this._call) return

    this._selfId = this._call.self?.id

    this.subscriptions.push(
      this._call.layoutLayers$.subscribe(layers => {
        this._layoutLayersValue = layers
        this.requestUpdate()
      })
    )
  }
}
```

**Null Safety Strategy**: Components continue observing observables even when values are null. Rendering is skipped gracefully, but subscriptions remain active to react when valid values arrive.

### 2. ResizeObserver Integration

```typescript
private setupResizeObserver(): void {
  const video = this.shadowRoot?.querySelector('video.mcu-video') as HTMLVideoElement
  const paddingWrapper = this.shadowRoot?.querySelector('.padding-wrapper') as HTMLDivElement

  if (!video || !paddingWrapper) return

  // Observe the component host element
  this.resizeObserver = new ResizeObserver(
    debounce((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        this.updatePaddingWrapper(width, height, video, paddingWrapper)
      }
    }, 100)
  )

  this.resizeObserver.observe(this)

  // Also listen for video intrinsic dimension changes
  this.videoResizeHandler = () => {
    const { clientWidth, clientHeight } = this
    this.updatePaddingWrapper(clientWidth, clientHeight, video, paddingWrapper)
  }

  video.addEventListener('resize', this.videoResizeHandler)
}

private updatePaddingWrapper(
  containerWidth: number,
  containerHeight: number,
  video: HTMLVideoElement,
  paddingWrapper: HTMLDivElement
): void {
  if (!video.videoWidth || !video.videoHeight) return

  const videoRatio = video.videoWidth / video.videoHeight
  const containerRatio = containerWidth / containerHeight

  // Calculate width to maintain aspect ratio
  if (videoRatio > containerRatio) {
    paddingWrapper.style.width = '100%'
  } else {
    paddingWrapper.style.width = `${containerHeight * videoRatio}px`
  }

  // Calculate padding bottom (aspect ratio trick)
  const maxPaddingBottom = (video.videoHeight / video.videoWidth) * 100
  const pb = (containerHeight / containerWidth) * 100
  paddingWrapper.style.paddingBottom = `${Math.min(pb, maxPaddingBottom)}%`
}
```

### 3. Component Composition with Slots

**call-media.ts (Parent with slot):**
```typescript
render() {
  return html`
    <div class="mcu-content">
      <div class="padding-wrapper">
        <div class="mcu-wrapper">
          <video
            class="mcu-video"
            autoplay
            playsinline
            muted
            .srcObject=${this._remoteStreamValue}
          ></video>
        </div>
        <div class="mcu-layers">
          <slot></slot>  <!-- Projects <participants> here -->
        </div>
      </div>
    </div>
  `
}
```

**participants.ts (Member overlays + slot):**
```typescript
private renderMemberOverlays() {
  if (!this._layoutLayersValue || this._layoutLayersValue.length === 0) {
    return null
  }

  return this._layoutLayersValue
    .filter(layer => layer.member_id && layer.member_id !== this._selfId)
    .map(layer => this.renderOverlay(layer))
}

private renderOverlay(layer: LayoutLayer) {
  const style = `
    position: absolute;
    top: ${layer.y}%;
    left: ${layer.x}%;
    width: ${layer.width}%;
    height: ${layer.height}%;
    opacity: ${layer.visible ? 1 : 0};
    overflow: hidden;
    transition: opacity 0.3s ease;
    pointer-events: none;
  `

  return html`
    <div class="member-overlay member-overlay-${layer.member_id}" style="${style}">
      <!-- Member overlay content -->
    </div>
  `
}

render() {
  return html`
    ${this.renderMemberOverlays()}
    <slot></slot>  <!-- Projects <self-media> here -->
  `
}
```

**self-media.ts (Local video overlay):**
```typescript
private getSelfLayer(): LayoutLayer | undefined {
  return this._layoutLayersValue.find(layer => layer.member_id === this._selfId)
}

render() {
  const layer = this.getSelfLayer()
  // Decision: Skip rendering but continue observing - return null allows reactive updates
  if (!layer) return null

  const style = `
    position: absolute;
    top: ${layer.y}%;
    left: ${layer.x}%;
    width: ${layer.width}%;
    height: ${layer.height}%;
    opacity: ${layer.visible ? 1 : 0};
    overflow: hidden;
    transition: opacity 0.3s ease;
    pointer-events: none;
  `

  const videoStyle = this.mirror
    ? 'transform: scale(-1, 1); -webkit-transform: scale(-1, 1);'
    : ''

  return html`
    <div class="local-overlay" style="${style}">
      <video
        class="local-video"
        style="width: 100%; height: 100%; object-fit: cover; ${videoStyle}"
        autoplay
        playsinline
        muted
        disablePictureInPicture
        .srcObject=${this._localStreamValue}
      ></video>
    </div>
  `
}
```

### 4. Component Styles

**call-media.ts:**
```typescript
static styles = css`
  :host {
    display: block;
    width: 100%;
    height: 100%;
  }

  .mcu-content {
    position: relative;
    width: 100%;
    height: 100%;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .padding-wrapper {
    padding-bottom: 56.25%; /* Default 16:9 */
    position: relative;
    width: 100%;
    transition: padding-bottom 0.3s ease;
  }

  .mcu-wrapper {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
  }

  .mcu-video {
    width: 100%;
    max-height: 100%;
    display: block;
  }

  .mcu-layers {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
`
```

**participants.ts:**
```typescript
static styles = css`
  :host {
    display: contents;  /* Doesn't create a box, children inherit positioning */
  }

  .member-overlay {
    box-sizing: border-box;
  }
`
```

**self-media.ts:**
```typescript
static styles = css`
  :host {
    display: contents;  /* Doesn't create a box, children inherit positioning */
  }

  .local-overlay {
    box-sizing: border-box;
  }

  video {
    display: block;
  }
`
```

## Implementation Sequence

### Phase 1: Foundation (~1.5 hours)
1. Create directory structure: `ui/src/utils/`, `ui/src/types/`, `ui/src/context/`
2. Implement `debounce.ts`
3. Implement `video.ts` utilities
4. Create `types/index.ts` with LayoutLayer, VideoPosition
5. Create `context/call-context.ts` with createContext
6. Update `utils/index.ts` and `context/index.ts` exports
7. Add rxjs and @lit/context to `ui/package.json`
8. Run `npm install` in ui directory

### Phase 2: call-media Component (~1.5 hours)
1. Create `call-media.ts`
2. Define class extending LitElement
3. Add @property for call and @provide for context
4. Add internal state properties (_remoteStreamValue, subscriptions, ResizeObserver refs)
5. Implement `connectedCallback()` with context provision
6. Implement `setupSubscriptions()` for call.remoteStream$ only
7. Implement `disconnectedCallback()` with cleanup
8. Implement basic `render()` method with slot
9. Add component styles

### Phase 3: participants Component (~1.5 hours)
1. Create `participants.ts`
2. Define class extending LitElement
3. Add @consume decorator for call context
4. Add internal state (_layoutLayersValue, _selfId, subscriptions)
5. Implement `connectedCallback()` and `setupSubscriptions()`
6. Implement `renderMemberOverlays()` to filter and render member overlays
7. Implement `renderOverlay(layer)` for individual overlay
8. Implement `render()` with member overlays and slot
9. Add component styles with `display: contents`

### Phase 4: self-media Component (~1.5 hours)
1. Create `self-media.ts`
2. Define class extending LitElement
3. Add @consume decorator for call context
4. Add @property for mirror flag
5. Add internal state (_localStreamValue, _layoutLayersValue, _selfId, subscriptions)
6. Implement `connectedCallback()` and `setupSubscriptions()`
7. Implement `getSelfLayer()` to find self in layoutLayers
8. Implement `render()` with conditional overlay and mirror logic
9. Add component styles with `display: contents`

### Phase 5: Video Stream Handling (~1 hour)
1. In call-media: Implement `attachRemoteStream()`
2. In call-media: Implement `waitForVideoReady()` integration in `firstUpdated()`
3. In call-media: Add stream cleanup in `cleanupVideoElement()`
4. Test video element creation and stream attachment
5. Verify local stream in self-media renders correctly

### Phase 6: ResizeObserver (~1.5 hours)
1. In call-media: Implement `setupResizeObserver()`
2. In call-media: Implement `updatePaddingWrapper()` with aspect ratio logic
3. Add video 'resize' event listener
4. Test with different container sizes
5. Test with different video aspect ratios (16:9, 4:3, 9:16)
6. Verify overlays maintain correct positioning

### Phase 7: Component Registration & Exports (~30 minutes)

**Decision: Component naming without prefix**

1. Register components in their respective files:
   - `call-media.ts`: Use `@customElement('call-media')` decorator
   - `participants.ts`: Use `@customElement('participants')` decorator
   - `self-media.ts`: Use `@customElement('self-media')` decorator
2. Export components from `ui/src/index.ts`
3. Verify TypeScript types are exported
4. Run `npm run build` in ui directory
5. Check for build errors

**Component Registration Pattern** (following example-button.ts):
```typescript
import { customElement } from 'lit/decorators.js';

@customElement('call-media')
export class CallMedia extends LitElement {
  // ...
}

// Declare global type for TypeScript
declare global {
  interface HTMLElementTagNameMap {
    'call-media': CallMedia;
  }
}
```

### Phase 8: Edge Cases & Polish (~1.5 hours)
1. Handle missing/undefined call context gracefully
2. Add null checks for video elements
3. Handle empty layoutLayers array
4. Test with no local stream (audio only)
5. Test with no remote stream
6. Test participants without self-media child
7. Add JSDoc comments for public API
8. Verify TypeScript types

### Phase 9: Manual Testing (~1.5 hours)

**Decision: Manual testing initially with test HTML page**

1. Create test HTML page in ui directory (`ui/test-page.html` or use `ui/index.html`)
2. Mock Call object with BehaviorSubject observables
3. Test full component hierarchy: call-media > participants > self-media
4. Test component lifecycle (connect/disconnect)
5. Test memory leaks (verify unsubscription)
6. Test ResizeObserver cleanup
7. Test context propagation
8. Test mirror toggle
9. Test null safety: component handles missing call, null streams, empty layoutLayers
10. Verify no console errors

**Test Scenarios**:
- Initial render with valid call object
- Stream updates (change BehaviorSubject values)
- Layout layer updates
- Null/undefined values (call, streams, layoutLayers)
- Component mount/unmount cycles
- Mirror toggle on/off

## Critical Files to Reference

1. **`/home/jpsantos/Development/signalwire/signalwire-js/packages/js/src/buildVideoElement.ts`**
   - Source implementation with all business logic
   - DOM structure reference
   - Event handling patterns

2. **`/home/jpsantos/Development/signalwire/signalwire-js/packages/js/src/utils/videoElement.ts`**
   - `buildVideo()` - Video element factory
   - `waitForVideoReady()` - Ready state handling
   - `createRootElementResizeObserver()` - Resize logic
   - `makeLayoutChangedHandler()` - Overlay positioning

3. **`/home/jpsantos/Development/signalwire/signalwire-js/packages/js/src/VideoOverlays.ts`**
   - `LocalVideoOverlay` class - Mirror and visibility logic
   - `UserOverlay` class - Overlay management

4. **`/home/jpsantos/Development/signalwire/signalwire-typescript/src/core/model/Call.ts`**
   - Call interface with observable definitions
   - Property names and types

5. **`/home/jpsantos/Development/signalwire/signalwire-typescript/src/core/RPCMessages/interfaces.ts`**
   - LayoutLayer type definition
   - VideoPosition type definition

6. **`/home/jpsantos/Development/signalwire/signalwire-typescript/ui/src/components/example-button.ts`**
   - Lit component pattern reference
   - Property decorators
   - Event handling
   - Custom element registration

## Migration Mapping

| Original Concept | Component Equivalent |
|-----------------|---------------------|
| `rootElement` parameter | Component's shadow root |
| `buildVideo()` function | `createVideoElement()` utility |
| `makeLayoutChangedHandler()` | `renderOverlays()` method |
| `setVideoMediaTrack()` | `attachMediaStream()` utility |
| `waitForVideoReady()` | `waitForVideoReady()` utility |
| `createRootElementResizeObserver()` | `setupResizeObserver()` method |
| `cleanupElement()` | `cleanupVideoElements()` method |
| `overlayMap: Map<string, Overlay>` | Rendered inline via template |
| `LocalVideoOverlay` class | Inline template in `renderOverlay()` |
| Event listeners (on/off) | RxJS observable subscriptions |
| `room.on('layout.changed')` | `layoutLayers$` subscription |
| `room.on('track')` | `remoteStream$` subscription |

## Success Criteria

### Must Have
- ✓ call-media renders remote video element
- ✓ Context API properly shares call object to child components
- ✓ participants component renders member overlays (excluding self)
- ✓ self-media component renders local video overlay
- ✓ Observable changes trigger re-renders in all components
- ✓ ResizeObserver maintains aspect ratio without cropping
- ✓ Overlays position correctly based on layoutLayers
- ✓ Local video overlay mirrors when mirror=true
- ✓ Components work with and without children (e.g., participants without self-media)
- ✓ No memory leaks on component disconnect
- ✓ Automatic cleanup (subscriptions + observers)
- ✓ TypeScript compilation without errors

### Should Have
- ✓ Full JSDoc documentation for all components
- ✓ Graceful handling of null/undefined values
- ✓ Works correctly with nested Shadow DOM
- ✓ CSS transitions for smooth opacity changes
- ✓ Defensive programming (null checks)
- ✓ display: contents for child components (no extra boxes)

### Nice to Have
- CSS parts for external styling
- Events for video ready, stream attached, etc.
- Accessibility attributes (aria-labels)
- Additional child components (e.g., screen-share overlay)

## Estimated Effort

- **Total Lines of Code**: ~750-850 lines (reduced due to type re-exports)
  - call-media component: ~300-350 lines
  - participants component: ~200-250 lines
  - self-media component: ~150-200 lines
  - Utilities: ~120 lines
  - Types: ~10 lines (re-exports only)
  - Context: ~50 lines
  - Exports/config: ~20 lines

- **Total Time**: ~10-12 hours (manual testing approach)
  - Foundation: 1 hour (simplified types)
  - call-media component: 1.5 hours
  - participants component: 1.5 hours
  - self-media component: 1.5 hours
  - Video stream handling: 1 hour
  - ResizeObserver: 1.5 hours
  - Component registration: 0.5 hours
  - Edge cases & polish: 1.5 hours
  - Manual testing: 1.5 hours

## Risks & Mitigations

1. **Risk**: ResizeObserver performance issues with frequent updates
   - **Mitigation**: Debounce at 100ms

2. **Risk**: Memory leaks from unsubscribed observables in multiple components
   - **Mitigation**: Comprehensive cleanup in disconnectedCallback() for all components

3. **Risk**: Video element not ready when attaching stream
   - **Mitigation**: Use waitForVideoReady() promise

4. **Risk**: Overlay positioning incorrect with nested Shadow DOM
   - **Mitigation**: Use percentages for positioning (relative to parent) and `display: contents`

5. **Risk**: Type mismatches between packages
   - **Mitigation**: Import types from core package as single source of truth

6. **Risk**: Context not propagating to child components
   - **Mitigation**: Use @lit/context with subscribe: true and test context flow

7. **Risk**: Components rendering before context is available
   - **Mitigation**: Add null checks and conditional rendering based on context availability

## Benefits of Composable API

1. **Flexibility**: Users can choose which overlays to render
2. **Extensibility**: Easy to add new overlay types (screen-share, annotations, etc.)
3. **Cleaner API**: No boolean flags, composition pattern is more declarative
4. **Reusability**: Components can be used independently or composed together
5. **Better TypeScript**: Each component has clear, focused types
6. **Easier Testing**: Test each component in isolation
7. **Progressive Enhancement**: Start with basic video, add overlays as needed

## Usage Examples

### Basic: Remote video only
```typescript
<call-media .call=${call}></call-media>
```

### With member overlays but no self video
```typescript
<call-media .call=${call}>
  <participants></participants>
</call-media>
```

### Full setup with mirrored local video
```typescript
<call-media .call=${call}>
  <participants>
    <self-media mirror=${true}></self-media>
  </participants>
</call-media>
```

### Future: Custom overlay types
```typescript
<call-media .call=${call}>
  <participants>
    <self-media mirror=${true}></self-media>
    <screen-share></screen-share>
    <annotations></annotations>
  </participants>
</call-media>
```
