import { makeRPCResponse } from './helpers';

import type { JSONRPCResponse } from './types/base';

export const RPCEventAckResponse = (id: string): JSONRPCResponse =>
  makeRPCResponse({ id, result: {} });
