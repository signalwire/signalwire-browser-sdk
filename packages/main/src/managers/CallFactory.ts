import { CallEventsManager } from './CallEventsManager';
import { WebRTCVertoManager } from './VertoManager';
import { WebRTCCall } from '../core/entities/Call';

import type { AttachManager } from './AttachManager';
import type { Address } from '../core/entities/Address';
import type { CallOptions } from '../core/entities/types/call.types';
import type { ClientSession } from '../interfaces/ClientSession';
import type { DeviceController } from '../interfaces/DeviceController';

/**
 * Factory for creating WebRTCCall instances with proper manager wiring.
 * Eliminates circular dependencies by centralizing Call and Manager creation.
 */
export class CallFactory {
  constructor(
    private sessionManager: ClientSession,
    private deviceController: DeviceController,
    private attachManager: AttachManager
  ) {}

  /**
   * Create a new WebRTCCall with properly initialized managers
   */
  createCall(address: Address, options: CallOptions): WebRTCCall {
    const call = new WebRTCCall(
      this.sessionManager,
      options,
      {
        initializeManagers: (callInstance: WebRTCCall) => {
          const vertoManager = new WebRTCVertoManager(
            callInstance,
            this.attachManager,
            this.deviceController,
            {
              nodeId: options.nodeId,
              onError: (error: Error) => {
                callInstance.emitError(error);
              }
            }
          );

          const callEventsManager = new CallEventsManager(callInstance);

          return {
            vertoManager,
            callEventsManager
          };
        },
        deviceController: this.deviceController
      },
      address
    );

    return call;
  }
}
