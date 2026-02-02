# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **SignalWire TypeScript Monorepo** - a TypeScript-based WebRTC communication SDKs using RxJS observables for reactive state management. The library implements the Verto signaling protocol for real-time communication with SignalWire's infrastructure.

## Commands

### Development

```bash
npm install                    # Install all workspace dependencies
npm run dev:client-side       # Dev mode for client-side library
npm run dev:ui-components      # Dev mode for UI components
npm run dev:full-demo          # Dev mode for demo application
```

### Building

```bash
npm run build                  # Build all packages
npm run build:client-side     # Build client-side library only
npm run build:ui-components    # Build UI components only
npm run build:full-demo        # Build demo application only
```

### Testing

```bash
npm test                       # Run unit tests (vitest)
npm run test:ui                # Run tests with vitest UI
npm run test:coverage          # Run tests with coverage report
npm run test:integration       # Build and run Playwright integration tests

# Run a single test file
npx vitest packages/client-side/src/controllers/WebSocketController.test.ts
```

### Code Quality

```bash
npm run lint                   # ESLint on client-side/src
npm run lint:fix               # Auto-fix lint issues
npm run format                 # Prettier formatting
npm run type-check             # TypeScript type checking
```

## Architecture

### Monorepo Structure (npm workspaces)

- **`packages/client-side`** (`@signalwire/signalwire-js`) - Core WebRTC library
- **`packages/ui-components`** (`@signalwire/web-components`) - Lit-based web components
- **`packages/full-demo`** (`@signalwire/kitchen-sink-js`) - Demo application

### Core Library Architecture (`packages/client-side`)

The library follows a **reactive architecture** with RxJS observables throughout:

```
SubscriberClient (entry point)
    ├── TransportManager (WebSocket connection)
    │       └── WebSocketController (connection handling, reconnection)
    ├── ClientSessionManager (authentication, RPC execution)
    │       └── VertoManager (Verto protocol signaling)
    │               └── RTCPeerConnectionController (WebRTC peer connections)
    └── DeviceController (media device management)
```

**Key Patterns:**

1. **Destroyable Base Class** (`src/behaviors/Destroyable.ts`) - All stateful classes extend this for automatic cleanup of RxJS subscriptions and subjects. Creates managed `BehaviorSubject`, `ReplaySubject`, and `Subject` instances.

2. **Dependency Injection** (`src/containers/DependencyContainer.ts`) - Singleton container for shared dependencies (storage, WebSocket constructor, credentials).

3. **RPC Message System** (`src/core/RPCMessages/`) - JSON-RPC message builders and type guards for Verto protocol communication.

4. **Observable-First API** - All state is exposed as observables (e.g., `isConnected$`, `participants$`, `localStream$`, `status$`).

### Call Flow

1. `SubscriberClient` authenticates and connects via `TransportManager`
2. `ClientSessionManager` handles session lifecycle and creates calls
3. `WebRTCCallSession` manages individual call state
4. `WebRTCVertoManager` handles Verto signaling (invite, answer, bye, modify)
5. `RTCPeerConnectionController` manages WebRTC peer connections and media streams

### UI Components (`packages/ui-components`)

Lit-based web components using `@lit/context` for sharing call state:

- `sw-call-media` - Remote video display
- `sw-self-media` - Local video display
- `sw-participants` - Participant list

## Code Conventions

### TypeScript

- Strict mode enabled
- Use `type` imports for type-only imports: `import type { ... }`
- Prefer `const` enums for tree-shaking
- Explicit return types on exported functions (`@typescript-eslint/explicit-module-boundary-types`)

### RxJS

- All observables end with `$` suffix (e.g., `status$`, `participants$`)
- Use `takeUntil(this.destroyed$)` for cleanup in classes extending `Destroyable`
- Prefer `BehaviorSubject` for state that needs current value access

### Naming

- Classes: PascalCase
- Variables/functions: camelCase
- Constants: UPPER_CASE
- No `I` prefix for interfaces

### Imports

Organized in order: builtin → external → internal → parent/sibling → index → type

## Testing

- **Unit tests**: Vitest with happy-dom environment
- **Integration tests**: Playwright with fake media streams
- Test files: `*.test.ts` or `*.spec.ts`
- Coverage thresholds: 80% lines/functions/statements, 75% branches
