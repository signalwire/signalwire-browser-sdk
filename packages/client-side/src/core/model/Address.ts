import { defer, map, shareReplay, takeUntil, type Observable } from 'rxjs';

import { EntityCollectionTransformed } from '../../behaviors/Collection';
import { Destroyable } from '../../behaviors/Destroyable';
import { DependencyContainer } from '../../containers/DependencyContainer';
import { type ConversationMessageCollection } from '../../managers/ConversationsManager';
import { filterNull } from '../../operators';
import { DependencyError, UnimplementedError } from '../errors';

import type {
  AddressHistory,
  GetAddressResponse,
  GetConversationMessageResponse,
  ResourceType,
  TextMessage
} from '../interfaces';
import type { CallState } from './types/call.types';

type AddressState = GetAddressResponse;
export class Address extends Destroyable {
  private initConversationMessages = async (): Promise<ConversationMessageCollection> => {
    const { conversationManager } = DependencyContainer.instance;

    this._conversationMessages =
      this._conversationMessages ??
      (await conversationManager.getConversationMessageCollection(this.id));
    if (this._conversationMessages.hasMore) {
      this._conversationMessages.loadMore();
    }
    return this._conversationMessages;
  };

  public textMessages$ = defer(this.initConversationMessages).pipe(
    map(() => this.textMessage),
    shareReplay(1),
    takeUntil(this.destroyed$)
  );
  public history$ = defer(this.initConversationMessages).pipe(
    map(() => this.history),
    shareReplay(1),
    takeUntil(this.destroyed$)
  );
  private _conversationMessages?: ConversationMessageCollection;

  private _state$ = this.createBehaviorSubject<AddressState | null>(null);

  private _history$?: EntityCollectionTransformed<GetConversationMessageResponse, AddressHistory>;

  private _textMessages$?: EntityCollectionTransformed<GetConversationMessageResponse, TextMessage>;

  // TODO this should be a dynamic view of the address existing calls,
  // independent if the user is on the call or not.
  // Requires new Backend features
  // private _callsStates$ = this.createBehaviorSubject<CallState[]>([]);

  constructor() {
    super();
  }

  /** @internal */
  public upnext(state: Partial<AddressState>): void {
    const update = {
      ...this._state$,
      ...state
    } as AddressState;
    this._state$.next(update);
  }

  /** @internal */
  public get state(): AddressState | null {
    return this._state$.value;
  }

  public get id(): string {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.id;
  }

  public get name(): string {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.id;
  }

  public get createdAt(): string {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.created_at;
  }

  public get defaultChannel(): string | undefined {
    return this.type === 'room' ? this.channels.video : this.channels.audio;
  }

  public get displayName$(): Observable<string> {
    return this._state$.pipe(
      filterNull(),
      map((state) => state.display_name),
      takeUntil(this.destroyed$)
    );
  }

  public get displayName(): string {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.display_name;
  }

  public get previewUrl$(): Observable<string | undefined> {
    return this._state$.pipe(
      filterNull(),
      map((state) => state.preview_url),
      takeUntil(this.destroyed$)
    );
  }

  public get previewUrl(): string | undefined {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.preview_url;
  }

  public get coverUrl$(): Observable<string | undefined> {
    return this._state$.pipe(
      filterNull(),
      shareReplay(1),
      map((state) => state.cover_url),
      takeUntil(this.destroyed$)
    );
  }

  public get coverUrl(): string | undefined {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.cover_url;
  }

  public get resourceId$(): Observable<string> {
    return this._state$.pipe(
      filterNull(),
      shareReplay(1),
      map((state) => state.resource_id),
      takeUntil(this.destroyed$)
    );
  }

  public get resourceId(): string {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.resource_id;
  }

  public get type$(): Observable<ResourceType> {
    return this._state$.pipe(
      filterNull(),
      shareReplay(1),
      map((state) => state.type),
      takeUntil(this.destroyed$)
    );
  }

  public get type(): ResourceType {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.type;
  }

  public get channels$(): Observable<{
    audio?: string;
    messaging?: string;
    video?: string;
  }> {
    return this._state$.pipe(
      filterNull(),
      shareReplay(1),
      map((state) => state.channels),
      takeUntil(this.destroyed$)
    );
  }

  public get channels(): {
    audio?: string;
    messaging?: string;
    video?: string;
  } {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.channels;
  }

  public get locked(): boolean {
    if (!this._state$.value) {
      throw new DependencyError('state not initialized');
    }
    return this._state$.value.locked;
  }

  public get locked$(): Observable<boolean> {
    return this._state$.pipe(
      filterNull(),
      shareReplay(1),
      map((state) => state.locked),
      takeUntil(this.destroyed$)
    );
  }

  public async sendText(text: string): Promise<void> {
    return DependencyContainer.instance.conversationManager.sendText(text, this.id);
  }

  public get textMessage():
    | EntityCollectionTransformed<GetConversationMessageResponse, TextMessage>
    | undefined {
    if (!this._conversationMessages) {
      return;
    }
    this._textMessages$ =
      this._textMessages$ ??
      new EntityCollectionTransformed<GetConversationMessageResponse, TextMessage>(
        this._conversationMessages,
        (item): item is GetConversationMessageResponse =>
          (item as GetConversationMessageResponse).subtype === 'chat',
        (item) =>
          ({
            id: item.id,
            text: item.text,
            fromAddress$: DependencyContainer.instance.directoryManager.get$(
              item.from_fabric_address_id
            )
          }) as TextMessage
      );
    return this._textMessages$;
  }

  public get history():
    | EntityCollectionTransformed<GetConversationMessageResponse, AddressHistory>
    | undefined {
    if (!this._conversationMessages) {
      return;
    }
    this._history$ =
      this._history$ ??
      new EntityCollectionTransformed<GetConversationMessageResponse, AddressHistory>(
        this._conversationMessages,
        (item): item is GetConversationMessageResponse =>
          (item as GetConversationMessageResponse).subtype === 'log',
        (item) =>
          ({
            id: item.id,
            kind: item.kind,
            status: item.details.status,
            started: item.details.start_time,
            ended: item.details.end_time,
            fromAddress$: DependencyContainer.instance.directoryManager.get$(
              item.from_fabric_address_id
            )
          }) as AddressHistory
      );
    return this._history$;
  }

  public get activity$(): Observable<CallState[]> {
    // NEEDS Presence
    throw new UnimplementedError();
  }

  public get activity(): CallState[] {
    // NEEDS Presence
    throw new UnimplementedError();
  }
}
