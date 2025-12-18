import { firstValueFrom, map, type Observable } from 'rxjs';

import { EntityCollection, Fetcher } from '../behaviors/Collection';
import { DependencyContainer } from '../containers/DependencyContainer';
import { Destroyable, type GetAddressResponse } from '../core';
import { GET_PARAMS } from './HTTPRequestManager';
import { Address } from '../core/model/Address';
import { isConversationMessageUpdatedMetadata } from '../core/RPCMessages/guards/events.guards';
import { filterAs, filterNull } from '../operators';
import { isEmptyArray } from '../utils/arrays';
import { getLogger } from '../utils/logger';
import { warnup } from '../utils/warnup';

import type { ClientSessionManager } from './ClientSessionManager';
import type { PaginatedResponse } from '../behaviors/types/collection.types';

const logger = getLogger();

class AddressFetcher extends Fetcher<GetAddressResponse> {
  //

  constructor() {
    super('/api/fabric/addresses', 'sort_by=name&sort_order=asc');
  }

  async name(name: unknown): Promise<GetAddressResponse | undefined> {
    const { http } = DependencyContainer.instance;
    const response = await http.request({
      ...GET_PARAMS,
      url: `${this.endpoint}?name=${encodeURIComponent(name as string)}`
    });
    if (response.ok && !!response.body) {
      const result = JSON.parse(response.body) as PaginatedResponse<GetAddressResponse>;
      if (!isEmptyArray(result.data)) {
        return result.data[0];
      }
    }
    logger.error('Failed to fetch addresses');
  }
}

export class AddressStateCollection extends EntityCollection<GetAddressResponse> {
  constructor(update$: Observable<Partial<GetAddressResponse>>) {
    super(new AddressFetcher(), update$);
  }
}

export class DirectoryManager extends Destroyable {
  private addNewAddress = (id: string): void => {
    const address = new Address();
    const observable = this._statesCollection.get$(id)?.pipe(
      filterNull(),
      map((data) => {
        address.upnext(data);
        return address;
      })
    );
    if (observable) {
      warnup(observable);
      this._observableRegistry.set(id, observable);
    }
    this._addressesInstances.set(id, address);
  };
  private _addresses$ = this.createBehaviorSubject<Address[]>([]);
  private _statesCollection: AddressStateCollection;
  private _addressesInstances = new Map<string, Address>();
  private _observableRegistry = new Map<string, Observable<Address>>();
  constructor(clientSession: ClientSessionManager) {
    super();
    this._statesCollection = new AddressStateCollection(
      clientSession.signalingEvent$.pipe(
        filterAs(isConversationMessageUpdatedMetadata, 'params'),
        // TODO needs Conversation API Fixes
        map((params) => ({}) as Partial<GetAddressResponse>)
      )
    );
    this.initSubscriptions();
  }

  private initSubscriptions(): void {
    this.subscribeTo(this._statesCollection.updated$, () => {
      const existing = Array.from(this._addressesInstances.values().map((address) => address.id));
      const newStates = this._statesCollection.values.filter(
        (state) => !existing.includes(state.id)
      );
      if (!isEmptyArray(newStates)) {
        newStates.forEach((state) => this.addNewAddress(state.id));
        this._addresses$.next(Array.from(this._addressesInstances.values()));
      }
    });
  }

  public get addresses$(): Observable<Address[]> {
    return this._addresses$.asObservable();
  }

  public get addresses(): Address[] {
    return this._addresses$.value;
  }

  public get hasMore$(): Observable<boolean> {
    return this._statesCollection.hasMore$;
  }

  public get loading$(): Observable<boolean> {
    return this._statesCollection.loading$;
  }

  public loadMore(): void {
    if (this._statesCollection.hasMore) {
      this._statesCollection.loadMore();
    }
  }

  public get$(id: string): Observable<Address> | undefined {
    if (!this._observableRegistry.has(id)) {
      this.addNewAddress(id);
    }
    return this._observableRegistry.get(id);
  }

  public get(addressId: string): Address | undefined {
    return this._addressesInstances.get(addressId);
  }

  public async findAddressIdByName(name: string): Promise<string | undefined> {
    let addressId = this._addressesInstances.values().find((addr) => addr.name === name)?.id;
    if (!addressId) {
      const found$ = await this._statesCollection.find$('name', name);
      if (found$) {
        const state = await firstValueFrom(found$);
        this.addNewAddress(state.id);
        addressId = state.id;
      }
    }
    return addressId;
  }
}
