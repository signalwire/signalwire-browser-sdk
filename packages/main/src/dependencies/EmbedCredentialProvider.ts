import { RequestError, RequestTimeoutError } from "../core/errors";
import { getLogger } from "../utils/logger";
import { CredentialsProvider } from "./interfaces";

const logger = getLogger();

export class EmbedTokenCredentialProvider implements CredentialsProvider {
    constructor(private host: string, private embedToken: string) { }

    private async fetchSAT(): Promise<string> {
        const url = `https://${this.host}/api/fabric/embeds/tokens`;


        const timeout = 10000; // 10 seconds
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        try {
            const response = await fetch(url, {
                method: 'POST',
                body: JSON.stringify({ token: this.embedToken }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (response.ok) {
                const data = await response.json();
                return data.token;
            }

            throw new RequestError(`Failed to fetch SAT using embed token: ${response.status} ${response.statusText}`);
        } catch (error) {
            clearTimeout(timeoutId);

            if (error instanceof Error && error.name === 'AbortError') {
                throw new RequestTimeoutError(`Request timeout after ${timeout}ms`);
            }

            logger.error('[EmbedCredentialProvider] Request failed:', error);
            throw error;
        }
    }

    public async authenticate(): Promise<{ token: string; expiry_at: number }> {
        const sat = await this.fetchSAT();
        const expiryAt = Date.now() + 3600 * 1000;
        return { token: sat, expiry_at: expiryAt };
    }

    public async refresh(): Promise<{ token: string; expiry_at: number }> {
        return this.authenticate();
    }
}
