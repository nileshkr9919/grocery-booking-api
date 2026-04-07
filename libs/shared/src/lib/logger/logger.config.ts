import {randomUUID} from 'crypto';
import {Params} from 'nestjs-pino';

export const pinoLoggerConfig: Params = {
  pinoHttp: {
    level: process.env['LOG_LEVEL'] || 'info',
    transport: process.env['NODE_ENV'] !== 'production'
      ? {target: 'pino-pretty', options: {colorize: true, singleLine: true}}
      : undefined,
    redact: ['req.headers.authorization', 'body.password'],
    genReqId: (req) => {
      const existing = req.headers['x-request-id'];
      return existing ? String(existing) : randomUUID();
    },
  },
};
