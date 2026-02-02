import { buildRPCRequest, makeRPCResponse } from './helpers';

import type { SignalwirePingRequest } from './types/events';
import type { SignalwirePingResponse } from './types/methods';

export const RPCPing = (): SignalwirePingRequest => {
  return buildRPCRequest({
    method: 'signalwire.ping',
    params: {
      timestamp: Date.now() / 1000
    }
  });
};

export const RPCPingResponse = (id: string, timestamp?: number): SignalwirePingResponse => {
  return makeRPCResponse<SignalwirePingResponse>({
    id,
    result: {
      timestamp: timestamp ?? Date.now() / 1000
    }
  });
};
