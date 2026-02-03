/**
 * Public API entry point for @signalwire/signalwire-js
 *
 * IMPORTANT: This file should NEVER be imported by internal modules.
 * Internal modules must import directly from source files.
 *
 * This file defines the minimal public API surface for external consumers.
 */

// ============================================================================
// Main Entry Point
// ============================================================================

export { SubscriberClient } from './clients/SubscriberClient';

export { embeddableCall } from './utils/embeddableCall';

export { StaticCredentialProvider } from './dependencies/StaticCredentialProvider';

// ============================================================================
// Domain Model Classes (exported as values for instanceof and type guards)
// ============================================================================

export { Address } from './core/model/Address';
export { WebRTCCallSession as Call } from './core/model/Call';
export { Participant, SelfParticipant } from './core/model/Participant';
export { Subscriber } from './core/model/Subscriber';

// ============================================================================
// Domain Model Interfaces
// ============================================================================

export type { Directory } from './core/model/Directory';

// ============================================================================
// Type Guards (exported as values for runtime checks)
// ============================================================================

export { isSelfParticipant } from './core/model/Participant';

// ============================================================================
// Configuration
// ============================================================================

export { ClientPreferences } from './containers/PreferencesContainer';

// ============================================================================
// Essential Types (type-only exports)
// ============================================================================

// Client types
export type { SubscriberClientOptions, DialOptions } from './clients/SubscriberClient';

// Call types
export type {
  CallOptions,
  CallStatus,
  CallState,
  CallInterface
} from './core/model/types/call.types';

// Media types
export type { MediaOptions, MediaDirections, MediaDirection } from './core/types/media.types';

// Conversation types
export type { AddressHistory, TextMessage } from './core/types/conversation.types';

// Participant types
export type { ExecuteMethod } from './core/model/Participant';

// Common types (credentials, adapters)
export type { SDKCredential, WebSocketAdapter, NodeSocketAdapter } from './core/types/common.types';

// Quality metrics types
export type {
  QualityMetrics,
  VideoQualityMetrics,
  AudioQualityMetrics,
  NetworkQualityMetrics
} from './core/types/quality.types';

// Quality metrics accessor interfaces
export type {
  VideoQualityAccessor,
  AudioQualityAccessor,
  NetworkQualityAccessor
} from './controllers/QualityMetricsController';

// ============================================================================
// DO NOT EXPORT (Internal Implementation):
// - Behaviors (Destroyable, Fetchable)
// - Controllers (DeviceController, RTCPeerConnectionController, etc.)
// - Managers (DirectoryManager, TransportManager, ConversationsManager, etc.)
// - Containers (DependencyContainer, PreferencesContainer singleton)
// - Internal utilities and helpers
// - RPC Messages and protocol internals
// ============================================================================
