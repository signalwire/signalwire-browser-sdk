import type { GetAddressResponse } from './address.types';

export interface GetSubscriberInfoResponse {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  display_name?: string;
  job_title?: string;
  time_zone?: number;
  country?: string;
  region?: string;
  company_name?: string;
  push_notification_key: string;
  app_settings?: {
    display_name: string;
    scopes: string[];
  };
  fabric_addresses: GetAddressResponse[];
}
