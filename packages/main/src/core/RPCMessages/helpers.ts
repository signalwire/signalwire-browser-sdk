import { v4 as uuid } from 'uuid';

import type { JSONRPCRequest, JSONRPCResponse } from './types/base';

interface MakeRPCRequestParams<
  T extends string = 'execute',
  P extends Record<string, unknown> = Record<string, unknown>
> {
  id?: string;
  method: T;
  params: P;
}
export const buildRPCRequest = <
  T extends string = 'execute',
  P extends Record<string, unknown> = Record<string, unknown>
>(
  params: MakeRPCRequestParams<T, P>
): JSONRPCRequest<P> & { method: T; params: P } => {
  return {
    jsonrpc: '2.0' as const,
    id: params.id ?? uuid(),
    ...params
  };
};

interface MakeRPCResponseParams {
  id: string;
  result: Record<string, unknown>;
}
export const makeRPCResponse = <T extends JSONRPCResponse = JSONRPCResponse>(
  params: MakeRPCResponseParams
): T => {
  return {
    jsonrpc: '2.0' as const,
    ...params
  } as T;
};
