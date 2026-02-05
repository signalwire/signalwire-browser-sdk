import type { CredentialProvider } from './interfaces';
import type { SDKCredential } from '../core/types/common.types';

export class StaticCredentialProvider implements CredentialProvider {
  constructor(private credentials: SDKCredential) {}

  public async authenticate(): Promise<SDKCredential> {
    return Promise.resolve(this.credentials);
  }
}
