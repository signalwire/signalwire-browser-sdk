import { buildRPCRequest } from './helpers';

import type { JSONRPCRequest } from './types/base';

export interface RPCReauthenticateParams {
  project: string;

  jwt_token: string;
}

export const RPCReauthenticate = (authentication: RPCReauthenticateParams): JSONRPCRequest => {
  return buildRPCRequest({
    method: 'signalwire.reauthenticate',
    params: {
      authentication
    }
  });
};
