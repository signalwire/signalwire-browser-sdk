import type { JSONRPCRequest, JSONRPCResponse } from '../core/RPCMessages/types/base';
import type { PendingRPCOptions } from '../core/utils';
import type { Observable } from 'rxjs';

/**
 * Minimal interface for what Call needs from session management
 * need to interact with the session layer
 */
export interface CallSessionProvider {
  /**
   * Execute an RPC request through the session transport
   * @param request - The JSON-RPC request to execute
   * @param options - Optional RPC execution options (timeout, etc.)
   * @returns Promise resolving to the RPC response
   */
  execute<T extends JSONRPCResponse = JSONRPCResponse>(
    request: JSONRPCRequest,
    options?: PendingRPCOptions
  ): Promise<T>;

  /**
   * Observable stream of incoming signaling events
   * Used by Call to listen for call-related events from the server
   */
  readonly signalingEvent$: Observable<Record<string, unknown>>;

  /**
   * ICE servers configuration for WebRTC peer connections
   * Used by VertoManager to configure RTCPeerConnection
   */
  readonly iceServers: RTCIceServer[] | undefined;
}
