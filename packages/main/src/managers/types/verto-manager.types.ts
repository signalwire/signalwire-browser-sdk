// =============================================================================
// VERTO MANAGER TYPES
// =============================================================================
// This file contains types extracted from VertoManager.ts for better organization.

// =============================================================================
// EXECUTE VERTO OPTIONS
// =============================================================================

export interface ExecuteVertoOptions {
  callID?: string;

  node_id?: string;
  subscribe?: string[];
}

// =============================================================================
// SCREEN SHARE STATUS
// =============================================================================

export type ScreenShareStatus = 'none' | 'starting' | 'started' | 'stopping';

// =============================================================================
// SIGNALING STATUS
// =============================================================================

export type SignalingStatus =
  | 'trying'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'failed';

// =============================================================================
// WEBRTC VERTO MANAGER OPTIONS
// =============================================================================

export interface WebRTCVertoManagerOptions {
  nodeId?: string;
  reattach?: boolean;
  onError?: (error: Error) => void;
}
