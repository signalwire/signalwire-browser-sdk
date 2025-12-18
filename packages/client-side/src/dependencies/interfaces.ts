export type StorageScope = 'local' | 'session';
export interface Storage {
  setItem(key: string, value: string | null, scope: StorageScope): Promise<void> | void;
  getItem(key: string, scope: StorageScope): Promise<string | null> | string | null;
  removeItem(key: string, scope: StorageScope): Promise<void> | void;
}
