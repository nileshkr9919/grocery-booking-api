import {randomUUID} from 'crypto';
import {Params} from 'nestjs-pino';
import type {IncomingMessage} from 'http';

export const pinoLoggerConfig = {
  pinoHttp: {
    level: process.env['LOG_LEVEL'] || 'info',
    transport: process.env['NODE_ENV'] === 'development' && process.env['USE_PRETTY_LOGS'] === 'true'
      ? {target: 'pino-pretty', options: {colorize: true, singleLine: true}}
      : undefined,
    redact: ['req.headers.authorization', 'body.password'],
    genReqId: (req: IncomingMessage) => {
      const existing = req.headers['x-request-id'];
      return existing ? String(existing) : randomUUID();
    },
  },
} as Params;
