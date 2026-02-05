import { SubscriberClient } from '../clients/SubscriberClient';
import { DependencyError } from '../core/errors';
import { EmbedTokenCredentialProvider } from '../dependencies/EmbedTokenCredentialProvider';

import type { Call } from '../core/entities/types/call.types';

export interface EmbeddableCallOptions {
  to: string;
  embedToken: string;
  host: string;
}

export async function embeddableCall(options: EmbeddableCallOptions): Promise<Call> {
  const { to, embedToken, host } = options;
  const requiredFailed = [];

  if (!to) {
    requiredFailed.push('to');
  }

  if (!embedToken) {
    requiredFailed.push('embedToken');
  }

  if (!host) {
    requiredFailed.push('host');
  }

  if (requiredFailed.length > 0) {
    return Promise.reject(
      new DependencyError(`Missing required options: ${requiredFailed.join(', ')}`)
    );
  }

  const credentialProvider = new EmbedTokenCredentialProvider(host, embedToken);
  const client = new SubscriberClient(credentialProvider);

  const call = await client.dial(to);

  return call;
}
