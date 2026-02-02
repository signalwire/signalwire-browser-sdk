import log from 'loglevel';

interface LogFn {
  <T extends object>(obj: T, msg?: string, ...args: unknown[]): void;
  (obj: unknown, msg?: string, ...args: unknown[]): void;
  (msg: string, ...args: unknown[]): void;
}
export interface SDKLogger {
  fatal: LogFn;
  error: LogFn;
  warn: LogFn;
  info: LogFn;
  debug: LogFn;
  trace: LogFn;
}

export interface WsTrafficOptions {
  type: 'send' | 'recv' | 'http';
  payload: unknown;
}

export interface LoggerOptions {
  /** @internal */
  devTools?: boolean;
  /** @internal */
  debug?: {
    logWsTraffic?: boolean;
  };
  /** @internal */
  logger?: SDKLogger;
}

export interface InternalSDKLogger extends SDKLogger {
  wsTraffic: (options: WsTrafficOptions) => void;
}

const datetime = () => new Date().toISOString();
const defaultLogger = log.getLogger('signalwire');

const originalFactory = defaultLogger.methodFactory;
defaultLogger.methodFactory = (methodName, logLevel, loggerName) => {
  const rawMethod = originalFactory(methodName, logLevel, loggerName);

  return function (...args: unknown[]) {
    args.unshift(datetime(), '-');
    // eslint-disable-next-line prefer-spread
    rawMethod.apply(undefined, args);
  };
};

const defaultLoggerLevel = defaultLogger.levels.DEBUG;
// TODO: Enable this line when ready to set log level based on environment
// 'development' === process.env.NODE_ENV
//   ? defaultLogger.levels.DEBUG
//   : defaultLogger.getLevel();
defaultLogger.setLevel(defaultLoggerLevel);

let userLogger: SDKLogger | null;
const setLogger = (logger: SDKLogger | null): void => {
  userLogger = logger;
};

let debugOptions: LoggerOptions['debug'] = {};
const setDebugOptions = (options: unknown): void => {
  if (options == null) {
    debugOptions = {};
    return;
  }
  debugOptions = {
    ...debugOptions,
    ...options
  } as LoggerOptions['debug'];
};

const getLoggerInstance = (): SDKLogger => {
  return userLogger ?? (defaultLogger as unknown as SDKLogger);
};

const shouldStringify = (payload: WsTrafficOptions['payload']) => {
  //@ts-expect-error we don;t cara that payload is unknown
  if ('method' in payload && payload.method === 'signalwire.ping') {
    return false;
  }

  return true;
};

const wsTraffic: InternalSDKLogger['wsTraffic'] = ({ type, payload }) => {
  const logger = getLoggerInstance();
  const { logWsTraffic } = debugOptions ?? {};

  if (!logWsTraffic) {
    return undefined;
  }

  const msg = shouldStringify(payload) ? JSON.stringify(payload, null, 2) : payload;

  return logger.debug(`${type.toUpperCase()}: \n`, msg, '\n');
};

const getLogger = (): InternalSDKLogger => {
  const logger = getLoggerInstance();

  return new Proxy(logger, {
    get(target, prop: keyof InternalSDKLogger, receiver) {
      if (prop === 'wsTraffic') {
        return wsTraffic;
      }

      return Reflect.get(target, prop, receiver);
    }
  }) as InternalSDKLogger;
};

export { setLogger, getLogger, setDebugOptions };
