import type { Participant, SelfParticipant } from '../core/entities/Participant';
import type { CallStatus } from '../core/entities/types/call.types';
import type { LayoutLayer } from '../core/RPCMessages/types/common';
import type { Observable } from 'rxjs';

/**
 * Interface for Call Event Managers
 * Manages call state, participants, and room session events
 */
export interface CallEventsManagerProvider {
  readonly participants$: Observable<Participant[]>;
  readonly self$: Observable<SelfParticipant>;
  readonly self: SelfParticipant | null;
  readonly status$: Observable<CallStatus>;
  readonly status: CallStatus;
  readonly capabilities: string[];
  readonly capabilities$: Observable<string[]>;
  readonly recording$: Observable<boolean>;
  readonly recording: boolean;
  readonly streaming$: Observable<boolean>;
  readonly streaming: boolean;
  readonly layout$: Observable<string>;
  readonly layout: string | undefined;
  readonly layouts$: Observable<string[]>;
  readonly layouts: string[];
  readonly layoutLayers$: Observable<LayoutLayer[]>;
  readonly layoutLayers: LayoutLayer[];
  readonly locked$: Observable<boolean>;
  readonly locked: boolean;
  readonly raiseHandPriority$: Observable<boolean>;
  readonly raiseHandPriority: boolean;
  readonly meta$: Observable<Record<string, unknown>>;
  readonly meta: Record<string, unknown>;
  addCallId(callId: string): void;
  isCallIdValid(callId: string): boolean;
  isRoomSessionIdValid(roomSessionId: string): boolean;
  destroy(): void;
}
