import { Fetchable } from '../../behaviors/Fetchable';

import type { HTTPRequestController } from '../../controllers/HTTPRequestController';
import type { GetAddressResponse } from '../types/address.types';
import type { GetSubscriberInfoResponse } from '@signalwire/js';

/** Subscriber online presence state. */
export type SubscriberPresence = 'online' | 'offline' | 'busy';

/**
 * Authenticated subscriber profile.
 *
 * Fetched automatically when a {@link SubscriberClient} connects.
 * Contains identity, contact, and organization details.
 */
export class Subscriber extends Fetchable<GetSubscriberInfoResponse> {
  /** Unique subscriber identifier. */
  public id!: string;
  /** Subscriber email address. */
  public email!: string;
  /** First name. */
  public firstName?: string;
  /** Last name. */
  public lastName?: string;
  /** Display name shown to other participants. */
  public displayName?: string;
  /** Job title. */
  public jobTitle?: string;
  /** Time zone offset. */
  public timeZone?: number;
  /** Country code. */
  public country?: string;
  /** Region/state. */
  public region?: string;
  /** Company name. */
  public companyName?: string;
  /** Push notification key for mobile/web push. */
  public pushNotificationKey!: string;
  /** Application-level settings (display name, permission scopes). */
  public appSettings?: {
    displayName: string;
    scopes: string[];
  };
  /** Fabric addresses associated with this subscriber. */
  public addresses!: GetAddressResponse[];

  constructor(http: HTTPRequestController) {
    super('/api/fabric/subscriber/info', http);
  }

  // TODO:
  // public get presence$(): Observable<SubscriberPresence> {
  //   // NEEDS backend implementation
  //   throw new UnimplementedError();
  // }
  // public get presence(): SubscriberPresence {
  //   // NEEDS backend implementation
  //   throw new UnimplementedError();
  // }

  protected populateInstance(data: GetSubscriberInfoResponse): void {
    this.id = data.id;
    this.email = data.email;
    this.firstName = data.first_name;
    this.lastName = data.last_name;
    this.displayName = data.display_name;
    this.jobTitle = data.job_title;
    this.timeZone = data.time_zone;
    this.country = data.country;
    this.region = data.region;
    this.companyName = data.company_name;
    this.pushNotificationKey = data.push_notification_key;
    this.appSettings = data.app_settings
      ? {
          displayName: data.app_settings.display_name,
          scopes: data.app_settings.scopes
        }
      : undefined;
    this.addresses = data.fabric_addresses;
  }
}
