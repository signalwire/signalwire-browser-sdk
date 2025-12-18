import { makeRPCResponse } from './helpers';

import type { JSONRPCResponse } from './types/base';

export const RPCDisconnectResponse = (id: string): JSONRPCResponse => {
  return makeRPCResponse({
    id,
    result: {}
  });
};
