import pino from 'pino';
import { config } from '../config';

export function createLogger() {
  return pino({
    level: config.logging.level,
    transport:
      config.nodeEnv !== 'production'
        ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } }
        : undefined,
    base: { service: 'notification-preferences' },
  });
}

export type Logger = ReturnType<typeof createLogger>;
