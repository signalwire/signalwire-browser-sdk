import { buildRPCRequest } from './helpers';

import type { JSONRPCRequest } from './types/base';

interface WithToken {
  token: string;

  jwt_token?: never;
}
interface WithJWT {
  token?: never;

  jwt_token: string;
}
export type RPCConnectAuthentication = { project?: string } & (WithToken | WithJWT);
export interface RPCConnectParams {
  authentication: RPCConnectAuthentication;
  version?: typeof DEFAULT_CONNECT_VERSION;
  agent?: string;
  protocol?: string;

  authorization_state?: string;
  contexts?: string[];
  topics?: string[];
  eventing?: string[];

  event_acks?: boolean;
}

export interface Authorization {
  jti: string;

  project_id: string;

  fabric_subscriber: {
    version: number;

    expires_at: number;

    subscriber_id: string;

    application_id: string;

    project_id: string;

    space_id: string;
  };
}

export interface RPCConnectResult {
  identity: string;
  authorization: Authorization;
  protocol: string;

  ice_servers?: RTCIceServer[];
}

export const DEFAULT_CONNECT_VERSION = {
  major: 4,
  minor: 0,
  revision: 0
};

export const RPCConnect = (params: RPCConnectParams): JSONRPCRequest => {
  return buildRPCRequest({
    method: 'signalwire.connect',
    params: {
      version: DEFAULT_CONNECT_VERSION,

      event_acks: true,
      ...params
    }
  });
};
