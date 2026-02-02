import type { ResourceType } from './common.types';

/**
 * Pure address-related types (no implementation dependencies)
 * Types that reference model implementations are in interfaces.ts
 */

export interface GetAddressResponse {
  id: string;
  display_name: string;
  name: string;
  preview_url?: string;
  cover_url?: string;
  resource_id: string;
  type: ResourceType;
  channels: {
    audio?: string;
    messaging?: string;
    video?: string;
  };
  locked: boolean;
  created_at: string;
}
