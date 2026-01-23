import { ConferenceCallEventManager } from './CallEventsManager';
import { WebRTCVertoManager } from './VertoManager';
import { WebRTCCallSession } from '../core/model/Call';

import type { AttachManager } from './AttachManager';
import type { Address } from '../core/model/Address';
import type { CallOptions } from '../core/model/types/call.types';
import type { CallSessionProvider } from '../interfaces/CallSessionProvider';
import type { DeviceController } from '../interfaces/DeviceController';

/**
 * Factory for creating WebRTCCallSession instances with proper manager wiring.
 * Eliminates circular dependencies by centralizing Call and Manager creation.
 */
export class CallFactory {
  constructor(
    private sessionManager: CallSessionProvider,
    private deviceController: DeviceController,
    private attachManager: AttachManager
  ) {}

  /**
   * Create a new WebRTCCallSession with properly initialized managers
   */
  createCall(address: Address, options: CallOptions): WebRTCCallSession {
    const call = new WebRTCCallSession(this.sessionManager, options, address, {
      initializeManagers: (callInstance) => {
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
