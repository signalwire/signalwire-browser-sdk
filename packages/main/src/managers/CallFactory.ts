import { ConferenceCallEventManager } from './CallEventsManager';
import { WebRTCVertoManager } from './VertoManager';
import { WebRTCCall } from '../core/entities/Call';

import type { AttachManager } from './AttachManager';
import type { Address } from '../core/entities/Address';
import type { CallOptions } from '../core/entities/types/call.types';
import type { CallSessionProvider } from '../interfaces/CallSessionProvider';
import type { DeviceController } from '../interfaces/DeviceController';

/**
 * Factory for creating WebRTCCall instances with proper manager wiring.
 * Eliminates circular dependencies by centralizing Call and Manager creation.
 */
export class CallFactory {
  constructor(
    private sessionManager: CallSessionProvider,
    private deviceController: DeviceController,
    private attachManager: AttachManager
  ) {}

  /**
   * Create a new WebRTCCall with properly initialized managers
   */
  createCall(address: Address, options: CallOptions): WebRTCCall {
    const call = new WebRTCCall(this.sessionManager, options, address, {
      initializeManagers: (callInstance: WebRTCCall) => {
        const vertoManager = new WebRTCVertoManager(callInstance, this.attachManager, {
          nodeId: options.nodeId
        });

        const callEventsManager = new ConferenceCallEventManager(callInstance);

        return {
          vertoManager,
          callEventsManager
        };
      },
      deviceController: this.deviceController
    });

    return call;
  }
}
