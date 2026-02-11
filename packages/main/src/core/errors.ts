export class UnexpectedError extends Error {
  constructor(public at?: string) {
    super(`Unexpected Error${at ? ` at ${at}` : ''}`);
  }
}

export class UnimplementedError extends Error {
  constructor(public reason = 'Not Implemented') {
    super('Not Implemented');
  }
}

export class NotConnectedError extends Error {
  constructor(public reason = 'Not Connected') {
    super('Not Connected');
  }
}

export class InvalidCredentialsError extends Error {
  constructor(public reason = 'Invalid Credentials') {
    super(reason);
  }
}

export class WebSocketConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WebSocketConnectionError';
  }
}

export class TransportConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransportConnectionError';
  }
}

export class WebSocketTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WebSocketTimeoutError';
  }
}

export class RequestTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RequestTimeoutError';
  }
}

export class RequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RequestError';
  }
}

export class InvalidListenerError extends Error {
  constructor() {
    super('listener is not a function');
    this.name = 'InvalidListenerError';
  }
}

export class RPCTimeoutError extends Error {
  constructor(
    public requestId: string,
    public timeoutMs: number
  ) {
    super(`RPC request ${requestId} timed out after ${timeoutMs}ms`);
    this.name = 'RPCTimeoutError';
  }
}

export class AuthStateHandlerError extends Error {
  constructor(public error: unknown = null) {
    super('Error handling authorization state update');
    this.name = 'AuthStateHandlerError';
  }
}

export class InvalidStateTransitionError extends Error {
  constructor(
    public currentState: string,
    public targetState: string
  ) {
    super(`Invalid transition: cannot transition from "${currentState}" to "${targetState}"`);
    this.name = 'InvalidStateTransitionError';
  }
}

export class InvalidOptionError extends Error {
  constructor(
    public value: string,
    public availableOptions: string[]
  ) {
    super(
      `Invalid option: "${value}" must be one of the available options: ${availableOptions.join(', ')}`
    );
    this.name = 'InvalidOptionError';
  }
}

export class StorageNotAvailableError extends Error {
  constructor(public storageType: string = 'localStorage') {
    super(`${storageType} is not available in this environment`);
    this.name = 'StorageNotAvailableError';
  }
}

export class SerializationError extends Error {
  constructor(
    public key: string,
    public originalError: Error
  ) {
    super(`Failed to serialize value for key "${key}": ${originalError.message}`);
    this.name = 'SerializationError';
    this.cause = originalError;
  }
}

export class DeserializationError extends Error {
  constructor(
    public key: string,
    public originalError: Error
  ) {
    super(`Failed to deserialize value for key "${key}": ${originalError.message}`);
    this.name = 'DeserializationError';
    this.cause = originalError;
  }
}

export class StorageWriteError extends Error {
  constructor(
    public key: string,
    public originalError: Error
  ) {
    super(`Failed to write to storage for key "${key}": ${originalError.message}`);
    this.name = 'StorageWriteError';
    this.cause = originalError;
  }
}

export class StorageReadError extends Error {
  constructor(
    public key: string,
    public originalError: Error
  ) {
    super(`Failed to read from storage "${key}": ${originalError.message}`);
    this.name = 'StorageReadError';
    this.cause = originalError;
  }
}

export class InvalidStorageValueError extends Error {
  constructor(
    public key: string,
    public valueType: string
  ) {
    super(
      `Cannot serialize value of type "${valueType}" for key "${key}": This type cannot be serialized to JSON`
    );
    this.name = 'InvalidStorageValueError';
  }
}

export class DependencyError extends Error {
  constructor(public description: string) {
    super(`Dependency ${description} is not set or available.`);
    this.name = 'DependencyError';
  }
}

export class DeviceNotFoundError extends Error {
  constructor(public message: string) {
    super(message);
    this.name = 'DeviceNotFoundError';
  }
}

export class CallCreateError extends Error {
  constructor(
    public message: string,
    public error: unknown = null
  ) {
    super(message);
    this.name = 'CallCreateError';
    this.cause = error instanceof Error ? error : undefined;
  }
}

export class JSONRPCError extends Error {
  constructor(
    public code: number,
    message: string,
    public data?: unknown
  ) {
    super(message);
    this.name = 'JSONRPCError';
  }
}

export class InvalidParams extends Error {
  constructor(public message: string) {
    super(message);
    this.name = 'InvalidParams';
  }
}

export class ConversationError extends Error {
  constructor(public message: string) {
    super(message);
    this.name = 'ConversationError';
  }
}

export class VertoInviteHandlerError extends Error {
  constructor(public error: unknown = null) {
    super('Error handling Verto invite');
    this.name = 'VertoInviteHandlerError';
  }
}
export class HttpRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HttpRequestError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class VertoPongError extends Error {
  constructor(public originalError: unknown) {
    super('Failed to send Verto pong - call may disconnect');
    this.name = 'VertoPongError';
    this.cause = originalError instanceof Error ? originalError : undefined;
  }
}

export class MessageParseError extends Error {
  constructor(public originalError: unknown) {
    super('Failed to parse incoming WebSocket message');
    this.name = 'MessageParseError';
    this.cause = originalError instanceof Error ? originalError : undefined;
  }
}

export class CollectionFetchError extends Error {
  constructor(
    public operation: string,
    public originalError: unknown
  ) {
    super(`Collection fetch failed during ${operation}`);
    this.name = 'CollectionFetchError';
    this.cause = originalError instanceof Error ? originalError : undefined;
  }
}

export class MediaTrackError extends Error {
  constructor(
    public operation: string,
    public kind: string,
    public originalError: unknown
  ) {
    super(`Media track ${operation} failed for ${kind}`);
    this.name = 'MediaTrackError';
    this.cause = originalError instanceof Error ? originalError : undefined;
  }
}
