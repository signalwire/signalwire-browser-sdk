import { SubscriberClient } from '../browser-entry';
import { DependencyError } from '../core/errors';
import type { CallInterface } from '../core/model/types/call.types';
import { EmbedTokenCredentialProvider } from '../dependencies/EmbedCredentialProvider';

export interface EmbeddableCallOptions {
    to: string;
    embedToken: string;
    host: string;
}


export async function embeddableCall(options: EmbeddableCallOptions): Promise<CallInterface> {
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
        return Promise.reject(new DependencyError(`Missing required options: ${requiredFailed.join(', ')}`));
    }

    const credentialProvider = new EmbedTokenCredentialProvider(host, embedToken);
    const client = new SubscriberClient(credentialProvider);

    const call = await client.dial(to);

    return call;
}