export type StorageScope = 'local' | 'session';
export interface Storage {
  setItem(key: string, value: string | null, scope: StorageScope): Promise<void>;
  getItem(key: string, scope: StorageScope): Promise<string | null>;
  removeItem(key: string, scope: StorageScope): Promise<void>;
}

import type { SDKCredential } from '../core/types/common.types.js';

export interface CredentialsProvider {
  authenticate(): Promise<SDKCredential>;
  refresh?: () => Promise<SDKCredential>;
}
