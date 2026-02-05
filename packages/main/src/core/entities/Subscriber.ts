import { Fetchable } from '../../behaviors/Fetchable';

import type { HTTPRequestController } from '../../controllers/HTTPRequestController';
import type { GetAddressResponse } from '../types/address.types';
import type { GetSubscriberInfoResponse } from '@signalwire/js';

export type SubscriberPresence = 'online' | 'offline' | 'busy';
export class Subscriber extends Fetchable<GetSubscriberInfoResponse> {
  public id!: string;
  public email!: string;
  public firstName?: string;
  public lastName?: string;
  public displayName?: string;
  public jobTitle?: string;
  public timeZone?: number;
  public country?: string;
  public region?: string;
  public companyName?: string;
  public pushNotificationKey!: string;
  public appSettings?: {
    displayName: string;
    scopes: string[];
  };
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
