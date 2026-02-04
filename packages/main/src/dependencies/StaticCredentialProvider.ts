import type { SDKCredential } from '../browser-entry';
import type { CredentialsProvider } from './interfaces';

export class StaticCredentialProvider implements CredentialsProvider {
  constructor(private credentials: SDKCredential) {}

  public async authenticate(): Promise<SDKCredential> {
    return Promise.resolve(this.credentials);
  }
}
