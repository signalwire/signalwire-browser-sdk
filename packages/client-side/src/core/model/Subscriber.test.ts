import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Subscriber } from './Subscriber';
import type { GetSubscriberInfoResponse } from '@signalwire/js';
import type { GetAddressResponse } from '../interfaces';

describe('Subscriber', () => {
  describe('populateInstance', () => {
    let subscriber: Subscriber;

    beforeEach(() => {
      subscriber = new Subscriber();
    });

    describe('Happy path - all fields populated', () => {
      it('should populate all required fields with camelCase properties', () => {
        const mockAddress: GetAddressResponse = {
          id: 'addr-123',
          display_name: 'Test Address',
          name: 'test-address',
          resource_id: 'res-123',
          type: 'subscriber',
          channels: {
            audio: 'audio-channel',
            messaging: 'msg-channel',
            video: 'video-channel'
          },
          locked: false,
          created_at: '2024-01-01T00:00:00Z'
        };

        const data: GetSubscriberInfoResponse = {
          id: 'sub-123',
          email: 'test@example.com',
          first_name: 'John',
          last_name: 'Doe',
          display_name: 'John Doe',
          job_title: 'Software Engineer',
          time_zone: -5,
          country: 'US',
          region: 'NY',
          company_name: 'Acme Corp',
          push_notification_key: 'push-key-123',
          app_settings: {
            display_name: 'Test App',
            scopes: ['scope1', 'scope2']
          },
          fabric_addresses: [mockAddress]
        };

        subscriber['populateInstance'](data);

        expect(subscriber.id).toBe('sub-123');
        expect(subscriber.email).toBe('test@example.com');
        expect(subscriber.firstName).toBe('John');
        expect(subscriber.lastName).toBe('Doe');
        expect(subscriber.displayName).toBe('John Doe');
        expect(subscriber.jobTitle).toBe('Software Engineer');
        expect(subscriber.timeZone).toBe(-5);
        expect(subscriber.country).toBe('US');
        expect(subscriber.region).toBe('NY');
        expect(subscriber.companyName).toBe('Acme Corp');
        expect(subscriber.pushNotificationKey).toBe('push-key-123');
        expect(subscriber.appSettings).toEqual({
          displayName: 'Test App',
          scopes: ['scope1', 'scope2']
        });
        expect(subscriber.fabricAddresses).toEqual([mockAddress]);
      });

      it('should populate required fields only', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-456',
          email: 'minimal@example.com',
          push_notification_key: 'push-key-456',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.id).toBe('sub-456');
        expect(subscriber.email).toBe('minimal@example.com');
        expect(subscriber.pushNotificationKey).toBe('push-key-456');
        expect(subscriber.fabricAddresses).toEqual([]);
        expect(subscriber.firstName).toBeUndefined();
        expect(subscriber.lastName).toBeUndefined();
        expect(subscriber.displayName).toBeUndefined();
        expect(subscriber.jobTitle).toBeUndefined();
        expect(subscriber.timeZone).toBeUndefined();
        expect(subscriber.country).toBeUndefined();
        expect(subscriber.region).toBeUndefined();
        expect(subscriber.companyName).toBeUndefined();
        expect(subscriber.appSettings).toBeUndefined();
      });
    });

    describe('Happy path - optional fields', () => {
      it('should handle missing optional first_name', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.id).toBe('sub-789');
        expect(subscriber.firstName).toBeUndefined();
      });

      it('should handle missing optional last_name', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.lastName).toBeUndefined();
      });

      it('should handle missing optional display_name', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.displayName).toBeUndefined();
      });

      it('should handle missing optional job_title', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.jobTitle).toBeUndefined();
      });

      it('should handle missing optional time_zone', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.timeZone).toBeUndefined();
      });

      it('should handle missing optional country', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.country).toBeUndefined();
      });

      it('should handle missing optional region', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.region).toBeUndefined();
      });

      it('should handle missing optional company_name', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.companyName).toBeUndefined();
      });

      it('should handle missing optional app_settings', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-789',
          email: 'test@example.com',
          push_notification_key: 'push-key-789',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.appSettings).toBeUndefined();
      });
    });

    describe('Happy path - appSettings mapping', () => {
      it('should correctly map app_settings to camelCase', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-999',
          email: 'test@example.com',
          push_notification_key: 'push-key-999',
          app_settings: {
            display_name: 'My Custom App',
            scopes: ['read', 'write', 'admin']
          },
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.appSettings).toEqual({
          displayName: 'My Custom App',
          scopes: ['read', 'write', 'admin']
        });
      });

      it('should handle app_settings with empty scopes array', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-999',
          email: 'test@example.com',
          push_notification_key: 'push-key-999',
          app_settings: {
            display_name: 'App With No Scopes',
            scopes: []
          },
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.appSettings).toEqual({
          displayName: 'App With No Scopes',
          scopes: []
        });
      });
    });

    describe('Happy path - fabricAddresses mapping', () => {
      it('should handle multiple fabric addresses', () => {
        const addresses: GetAddressResponse[] = [
          {
            id: 'addr-1',
            display_name: 'Address 1',
            name: 'addr-1',
            resource_id: 'res-1',
            type: 'subscriber',
            channels: { audio: 'audio-1' },
            locked: false,
            created_at: '2024-01-01T00:00:00Z'
          },
          {
            id: 'addr-2',
            display_name: 'Address 2',
            name: 'addr-2',
            resource_id: 'res-2',
            type: 'app',
            channels: { video: 'video-2' },
            locked: true,
            created_at: '2024-01-02T00:00:00Z'
          }
        ];

        const data: GetSubscriberInfoResponse = {
          id: 'sub-multi',
          email: 'multi@example.com',
          push_notification_key: 'push-key-multi',
          fabric_addresses: addresses
        };

        subscriber['populateInstance'](data);

        expect(subscriber.fabricAddresses).toEqual(addresses);
        expect(subscriber.fabricAddresses).toHaveLength(2);
      });

      it('should handle empty fabric addresses array', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-empty',
          email: 'empty@example.com',
          push_notification_key: 'push-key-empty',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.fabricAddresses).toEqual([]);
        expect(subscriber.fabricAddresses).toHaveLength(0);
      });
    });

    describe('Edge cases - timeZone values', () => {
      it('should handle positive timezone', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-tz',
          email: 'tz@example.com',
          time_zone: 5,
          push_notification_key: 'push-key-tz',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.timeZone).toBe(5);
      });

      it('should handle negative timezone', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-tz',
          email: 'tz@example.com',
          time_zone: -8,
          push_notification_key: 'push-key-tz',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.timeZone).toBe(-8);
      });

      it('should handle zero timezone', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-tz',
          email: 'tz@example.com',
          time_zone: 0,
          push_notification_key: 'push-key-tz',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.timeZone).toBe(0);
      });
    });

    describe('Edge cases - special characters and unicode', () => {
      it('should handle special characters in string fields', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-special',
          email: 'test+tag@example.com',
          first_name: "O'Brien",
          last_name: 'Smith-Jones',
          display_name: 'Test & User',
          company_name: 'Acme & Co.',
          push_notification_key: 'push-key-special',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.email).toBe('test+tag@example.com');
        expect(subscriber.firstName).toBe("O'Brien");
        expect(subscriber.lastName).toBe('Smith-Jones');
        expect(subscriber.displayName).toBe('Test & User');
        expect(subscriber.companyName).toBe('Acme & Co.');
      });

      it('should handle unicode characters', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-unicode',
          email: 'test@例え.jp',
          first_name: 'José',
          last_name: 'Müller',
          display_name: '测试用户',
          push_notification_key: 'push-key-unicode',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.email).toBe('test@例え.jp');
        expect(subscriber.firstName).toBe('José');
        expect(subscriber.lastName).toBe('Müller');
        expect(subscriber.displayName).toBe('测试用户');
      });
    });

    describe('Edge cases - empty strings', () => {
      it('should handle empty string values', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-empty-strings',
          email: 'test@example.com',
          first_name: '',
          last_name: '',
          display_name: '',
          push_notification_key: 'push-key-empty',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        expect(subscriber.firstName).toBe('');
        expect(subscriber.lastName).toBe('');
        expect(subscriber.displayName).toBe('');
      });
    });

    describe('Type safety', () => {
      it('should maintain correct types for all properties', () => {
        const data: GetSubscriberInfoResponse = {
          id: 'sub-types',
          email: 'types@example.com',
          first_name: 'Type',
          last_name: 'Test',
          time_zone: -5,
          push_notification_key: 'push-key-types',
          app_settings: {
            display_name: 'Test',
            scopes: ['scope1']
          },
          fabric_addresses: []
        };

        subscriber['populateInstance'](data);

        // Type assertions to ensure correct types
        const id: string = subscriber.id;
        const email: string = subscriber.email;
        const firstName: string | undefined = subscriber.firstName;
        const lastName: string | undefined = subscriber.lastName;
        const timeZone: number | undefined = subscriber.timeZone;
        const pushKey: string = subscriber.pushNotificationKey;
        const appSettings: { displayName: string; scopes: string[] } | undefined =
          subscriber.appSettings;
        const addresses: GetAddressResponse[] = subscriber.fabricAddresses;

        expect(typeof id).toBe('string');
        expect(typeof email).toBe('string');
        expect(typeof firstName).toBe('string');
        expect(typeof lastName).toBe('string');
        expect(typeof timeZone).toBe('number');
        expect(typeof pushKey).toBe('string');
        expect(typeof appSettings).toBe('object');
        expect(Array.isArray(addresses)).toBe(true);
      });
    });

    describe('Re-population', () => {
      it('should correctly update properties when populateInstance is called multiple times', () => {
        const data1: GetSubscriberInfoResponse = {
          id: 'sub-first',
          email: 'first@example.com',
          first_name: 'First',
          push_notification_key: 'push-key-first',
          fabric_addresses: []
        };

        const data2: GetSubscriberInfoResponse = {
          id: 'sub-second',
          email: 'second@example.com',
          first_name: 'Second',
          last_name: 'User',
          push_notification_key: 'push-key-second',
          fabric_addresses: []
        };

        subscriber['populateInstance'](data1);
        expect(subscriber.id).toBe('sub-first');
        expect(subscriber.firstName).toBe('First');
        expect(subscriber.lastName).toBeUndefined();

        subscriber['populateInstance'](data2);
        expect(subscriber.id).toBe('sub-second');
        expect(subscriber.firstName).toBe('Second');
        expect(subscriber.lastName).toBe('User');
      });

      it('should clear optional fields when re-populated with data missing those fields', () => {
        const dataWithOptional: GetSubscriberInfoResponse = {
          id: 'sub-with',
          email: 'with@example.com',
          first_name: 'John',
          last_name: 'Doe',
          company_name: 'Acme',
          push_notification_key: 'push-key-with',
          fabric_addresses: []
        };

        const dataWithoutOptional: GetSubscriberInfoResponse = {
          id: 'sub-without',
          email: 'without@example.com',
          push_notification_key: 'push-key-without',
          fabric_addresses: []
        };

        subscriber['populateInstance'](dataWithOptional);
        expect(subscriber.firstName).toBe('John');
        expect(subscriber.lastName).toBe('Doe');
        expect(subscriber.companyName).toBe('Acme');

        subscriber['populateInstance'](dataWithoutOptional);
        expect(subscriber.firstName).toBeUndefined();
        expect(subscriber.lastName).toBeUndefined();
        expect(subscriber.companyName).toBeUndefined();
      });
    });
  });

  describe('constructor', () => {
    it('should set the correct API endpoint path', () => {
      const subscriber = new Subscriber();
      expect(subscriber.fromPath).toBe('/api/fabric/subscriber/info');
    });

    it('should extend Fetchable', () => {
      const subscriber = new Subscriber();
      expect(subscriber).toHaveProperty('fetched$');
      expect(subscriber).toHaveProperty('fromPath');
    });
  });
});
